const fs = require("fs");
const path = require("path");
const { Op } = require("sequelize");

const db = require("../models");
const pagination = require("../utils/pagination");
const {
  sendSponsorshipEmail,
  sendSponsorRegistrationThankYouEmail,
} = require("../utils/sendEmail");
const {
  uploadToCpanel,
  deleteFromCpanel,
} = require("../services/uploadToCpanel");

const {
  Members,
  Sponsor,
  Sponsorship,
  SponsorPackage,
  Tax,
  SponsorshipPayment,
} = db;

const toMinorUnits = (value) => {
  if (value === null || value === undefined || String(value).trim() === "") {
    return null;
  }

  const amount = Number(value);
  const minorUnits = Math.round(amount * 100);

  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
};

const getPaymentStatus = (amountPaid, totalAmount) => {
  if (amountPaid >= totalAmount) return "paid";
  if (amountPaid === 0) return "unpaid";
  return "partial";
};

const isValidDate = (value) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && !Number.isNaN(new Date(value).getTime()));

const createInitialPayment = async (
  sponsorship,
  amountPaid,
  body,
  transaction,
) => {
  if (amountPaid === 0) return null;

  return SponsorshipPayment.create(
    {
      sponsorship_id: sponsorship.id,
      amount: (amountPaid / 100).toFixed(2),
      payment_method: body.payment_method || null,
      reference: body.reference || body.payment_reference || null,
      paid_at: body.paid_at ? new Date(body.paid_at) : new Date(),
    },
    {
      transaction,
    },
  );
};

exports.createSponsorSponsorship = async (req, res) => {
  const logoFile = req.files?.logo?.[0];
  let uploadedLogoName;
  let transaction;
  let transactionCommitted = false;

  try {
    transaction = await db.sequelize.transaction();

    const {
      sponsor,
      sponsor_package_id,
      amount_paid = 0,
      payment_method,
      reference,
      payment_reference,
      paid_at,
      start_date,
      end_date,
      member_id,
    } = req.body;

    const memberId =
      typeof member_id === "string" && member_id.trim()
        ? member_id.trim()
        : null;

    let sponsorDetails = sponsor;
    if (typeof sponsorDetails === "string") {
      try {
        sponsorDetails = JSON.parse(sponsorDetails);
      } catch {
        await transaction.rollback();
        return res.status(400).json({
          message: "Sponsor details must be valid JSON",
        });
      }
    }

    if (
      !sponsorDetails ||
      typeof sponsorDetails !== "object" ||
      Array.isArray(sponsorDetails) ||
      typeof sponsorDetails.name !== "string" ||
      !sponsorDetails.name.trim() ||
      typeof sponsorDetails.email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sponsorDetails.email.trim()) ||
      typeof sponsorDetails.phone !== "string" ||
      !sponsorDetails.phone.trim() ||
      typeof sponsorDetails.address1 !== "string" ||
      !sponsorDetails.address1.trim() ||
      typeof sponsorDetails.country !== "string" ||
      !sponsorDetails.country.trim() ||
      !sponsor_package_id ||
      (member_id != null && memberId === null) ||
      (req.memberSponsorship && !memberId)
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message:
          "Sponsor name, valid email, phone, address, country and sponsor package are required, with a member ID for member sponsorships",
      });
    }

    const optionalSponsorFields = [
      "address2",
      "city",
      "state",
      "company",
      "website",
      "description",
    ];
    if (
      optionalSponsorFields.some(
        (field) =>
          sponsorDetails[field] !== undefined &&
          sponsorDetails[field] !== null &&
          typeof sponsorDetails[field] !== "string",
      ) ||
      !isValidDate(start_date) ||
      !isValidDate(end_date) ||
      !isValidDate(paid_at)
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message: "Invalid optional sponsor details or sponsorship dates",
      });
    }

    if (memberId) {
      const member = await Members.findOne({
        where: req.memberSponsorship
          ? { id: req.user.id, member_id: memberId }
          : { member_id: memberId },
        attributes: ["member_id"],
        transaction,
      });

      if (!member) {
        await transaction.rollback();
        return res.status(req.memberSponsorship ? 403 : 404).json({
          message: req.memberSponsorship
            ? "You can only create sponsorships for your own member account"
            : "Member not found",
        });
      }
    }

    const normalizedEmail = sponsorDetails.email.trim().toLowerCase();
    const normalizedPhone = sponsorDetails.phone.trim();
    const existingSponsor = await Sponsor.findOne({
      where: {
        [Op.or]: [{ email: normalizedEmail }, { phone: normalizedPhone }],
      },
      transaction,
    });

    if (existingSponsor) {
      await transaction.rollback();
      return res.status(409).json({
        message: "A sponsor with this email or phone already exists",
        data: { sponsor_id: existingSponsor.id },
      });
    }

    const sponsorPackage = await SponsorPackage.findByPk(sponsor_package_id, {
      transaction,
    });

    if (!sponsorPackage) {
      await transaction.rollback();
      return res.status(404).json({ message: "Sponsor package not found" });
    }

    if (sponsorPackage.status !== "active") {
      await transaction.rollback();
      return res.status(400).json({
        message: "Selected sponsor package is inactive",
      });
    }

    const totalAmount = toMinorUnits(sponsorPackage.discounted_amount);
    const amountPaid = req.memberSponsorship ? 0 : toMinorUnits(amount_paid);
    const paidAt = paid_at ? new Date(paid_at) : new Date();

    if (
      totalAmount === null ||
      amountPaid === null ||
      amountPaid < 0 ||
      amountPaid > totalAmount
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message: "Amount paid must be between zero and the package price",
      });
    }

    if (Number.isNaN(paidAt.getTime())) {
      await transaction.rollback();
      return res
        .status(400)
        .json({ message: "A valid payment date is required" });
    }

    if (
      payment_method !== undefined &&
      payment_method !== null &&
      typeof payment_method !== "string"
    ) {
      await transaction.rollback();
      return res.status(400).json({ message: "Invalid payment method" });
    }

    if (
      payment_reference !== undefined &&
      payment_reference !== null &&
      typeof payment_reference !== "string"
    ) {
      await transaction.rollback();
      return res.status(400).json({ message: "Invalid payment reference" });
    }
    if (
      reference !== undefined &&
      reference !== null &&
      typeof reference !== "string"
    ) {
      await transaction.rollback();
      return res.status(400).json({ message: "Invalid payment reference" });
    }

    let logoUrl = null;
    if (logoFile) {
      const remoteFolder = "sponsors/logos";
      uploadedLogoName = logoFile.filename;
      logoUrl = await uploadToCpanel(
        logoFile.path,
        remoteFolder,
        uploadedLogoName,
      );
    }

    const createdSponsor = await Sponsor.create(
      {
        name: sponsorDetails.name.trim(),
        email: normalizedEmail,
        phone: normalizedPhone,
        address1: sponsorDetails.address1.trim(),
        address2: sponsorDetails.address2?.trim() || null,
        city: sponsorDetails.city?.trim() || null,
        state: sponsorDetails.state?.trim() || null,
        country: sponsorDetails.country.trim(),
        company: sponsorDetails.company?.trim() || null,
        website: sponsorDetails.website?.trim() || null,
        logo: logoUrl,
        description: sponsorDetails.description?.trim() || null,
        status: req.memberSponsorship ? "inactive" : "active",
      },
      { transaction },
    );

    const sponsorship = await Sponsorship.create(
      {
        sponsor_id: createdSponsor.id,
        member_id: memberId,
        sponsor_package_id: sponsorPackage.id,
        amount: sponsorPackage.discounted_amount,
        amount_paid: (amountPaid / 100).toFixed(2),
        payment_status: getPaymentStatus(amountPaid, totalAmount),
        currency: sponsorPackage.currency,
        start_date: start_date || new Date().toISOString().slice(0, 10),
        end_date: end_date || null,
        status: req.memberSponsorship ? "draft" : "active",
      },
      { transaction },
    );

    const payment = await createInitialPayment(
      sponsorship,
      amountPaid,
      { payment_method, reference, payment_reference, paid_at: paidAt },
      transaction,
    );

    await transaction.commit();
    transactionCommitted = true;

    let emailSent = true;
    let emailError;
    try {
      if (req.memberSponsorship) {
        await sendSponsorRegistrationThankYouEmail({
          toEmail: createdSponsor.email,
          sponsorName: createdSponsor.name,
        });
      } else {
        await sendSponsorshipEmail({
          toEmail: createdSponsor.email,
          sponsorName: createdSponsor.name,
          packageName: sponsorPackage.title,
          amount: sponsorship.amount,
          amountPaid: sponsorship.amount_paid,
          amountDue: ((totalAmount - amountPaid) / 100).toFixed(2),
          currency: sponsorship.currency,
          paymentStatus: sponsorship.payment_status,
        });
      }
    } catch (error) {
      emailSent = false;
      emailError = error.message;
      console.error(
        req.memberSponsorship
          ? "Sponsor registration thank-you email failed:"
          : "Sponsorship confirmation email failed:",
        error,
      );
    }

    return res.status(201).json({
      message: emailSent
        ? req.memberSponsorship
          ? "Sponsor registration submitted successfully"
          : "Sponsor and sponsorship created successfully"
        : req.memberSponsorship
          ? "Sponsor registration submitted, but the thank-you email failed"
          : "Sponsor and sponsorship created, but the confirmation email failed",
      email_sent: emailSent,
      ...(emailError && { email_error: emailError }),
      data: {
        sponsor: createdSponsor,
        sponsorship: {
          ...sponsorship.toJSON(),
          payments: payment ? [payment] : [],
        },
      },
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

    if (uploadedLogoName && !transactionCommitted) {
      try {
        await deleteFromCpanel("sponsors/logos", uploadedLogoName);
      } catch (cleanupError) {
        console.error("Failed to clean up sponsor logo upload:", cleanupError);
      }
    }

    console.error("Create Sponsor and Sponsorship Error:", error);
    return res.status(500).json({
      message: "Failed to create sponsor and sponsorship",
      error: error.message,
    });
  } finally {
    if (logoFile?.path && fs.existsSync(logoFile.path)) {
      try {
        await fs.promises.unlink(logoFile.path);
      } catch (cleanupError) {
        console.error("Failed to remove temporary sponsor logo:", cleanupError);
      }
    }
  }
};
exports.createMemberSponsorship = (req, res) => {
  req.memberSponsorship = true;
  return exports.createSponsorSponsorship(req, res);
};

// Get All Sponsors
exports.getAllSponsors = async (req, res) => {
  try {
    const page = parseInt(req.query.page || 1, 10);
    const limit = parseInt(req.query.limit || 10, 10);

    const whereCondition = {};

    if (req.query.status) {
      whereCondition.status = req.query.status;
    }

    if (req.query.search) {
      const search = req.query.search;

      whereCondition[Op.or] = [
        {
          name: {
            [Op.like]: `%${search}%`,
          },
        },
        {
          email: {
            [Op.like]: `%${search}%`,
          },
        },
        {
          phone: {
            [Op.like]: `%${search}%`,
          },
        },
        {
          company: {
            [Op.like]: `%${search}%`,
          },
        },
      ];
    }

    const result = await pagination(Sponsor, {
      page,
      limit,
      where: whereCondition,

      include: [
        {
          model: Sponsorship,
          as: "sponsorships",
          required: false,

          include: [
            {
              model: SponsorshipPayment,
              as: "payments",
            },
            {
              model: SponsorPackage,
              as: "sponsor_package",
              attributes: [
                "id",
                "title",
                "price",
                "discounted_amount",
                "currency",
              ],
              include: [
                {
                  model: Tax,
                  as: "taxes",
                },
              ],
            },
          ],
        },
      ],

      order: [["created_at", "DESC"]],
    });

    // Remove sponsorships when there is no sponsorship
    const data = result.data.map((sponsor) => {
      const sponsorData = sponsor.toJSON();

      if (!sponsorData.sponsorships || sponsorData.sponsorships.length === 0) {
        delete sponsorData.sponsorships;
      }

      return sponsorData;
    });

    return res.status(200).json({
      message: "Sponsors fetched successfully",
      data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Get All Sponsors Error:", error);

    return res.status(500).json({
      message: "Failed to fetch sponsors",
      error: error.message,
    });
  }
};
// Get Sponsor By ID
exports.getSponsorById = async (req, res) => {
  try {
    const { id } = req.params;

    const sponsor = await Sponsor.findByPk(id, {
      include: [
        {
          model: Sponsorship,
          as: "sponsorships",
          required: false,
          include: [
            {
              model: SponsorPackage,
              as: "sponsor_package",
            },
          ],
        },
      ],
    });

    if (!sponsor) {
      return res.status(404).json({
        message: "Sponsor not found",
      });
    }

    return res.status(200).json({
      message: "Sponsor fetched successfully",
      data: sponsor,
    });
  } catch (error) {
    console.error("Get Sponsor Error:", error);

    return res.status(500).json({
      message: "Failed to fetch sponsor",
      error: error.message,
    });
  }
};

exports.getSponsorshipsByMemberId = async (req, res) => {
  const memberId = req.params.member_id?.trim();
  if (!memberId || memberId.length > 6) {
    return res.status(400).json({ message: "A valid member ID is required" });
  }

  try {
    const member = await Members.findOne({
      where: { member_id: memberId },
      attributes: ["id", "member_id", "name", "email", "phone"],
    });
    if (!member) {
      return res.status(404).json({ message: "Member not found" });
    }

    const sponsorships = await Sponsorship.findAll({
      where: { member_id: memberId },
      include: [
        {
          model: Members,
          as: "member",
          attributes: ["id", "member_id", "name", "email", "phone"],
        },
        { model: Sponsor, as: "sponsor" },
        {
          model: SponsorPackage,
          as: "sponsor_package",
          include: [{ model: Tax, as: "taxes" }],
        },
        {
          model: SponsorshipPayment,
          as: "payments",
          separate: true,
          order: [["paid_at", "DESC"]],
        },
      ],
      order: [["created_at", "DESC"]],
    });

    return res.status(200).json({
      message: "Member sponsorships fetched successfully",
      data: sponsorships,
    });
  } catch (error) {
    console.error("Get Member Sponsorships Error:", error);
    return res.status(500).json({
      message: "Failed to fetch member sponsorships",
      error: error.message,
    });
  }
};

// Update Sponsor
exports.updateSponsor = async (req, res) => {
  try {
    const { id } = req.params;

    const sponsor = await Sponsor.findByPk(id);

    if (!sponsor) {
      return res.status(404).json({
        message: "Sponsor not found",
      });
    }

    const {
      name,
      email,
      phone,
      address1,
      address2,
      city,
      state,
      country,
      company,
      website,
      description,
      status,
    } = req.body;

    // Check duplicate email / phone
    if (email || phone) {
      const existingSponsor = await Sponsor.findOne({
        where: {
          id: {
            [Op.ne]: id,
          },
          [Op.or]: [
            ...(email ? [{ email }] : []),
            ...(phone ? [{ phone }] : []),
          ],
        },
      });

      if (existingSponsor) {
        return res.status(409).json({
          message: "Another sponsor with this email or phone already exists",
        });
      }
    }

    // Handle new sponsor logo
    const logoFile = req.files?.logo?.[0];

    let logoUrl = sponsor.logo;

    if (logoFile) {
      const remoteFolder = "sponsors/logos";
      const newFileName = logoFile.originalname;
      const oldFileName = path.basename(sponsor.logo || "");

      // Only replace when a different file is uploaded
      if (newFileName !== oldFileName) {
        // Delete old logo
        if (sponsor.logo) {
          try {
            await deleteFromCpanel(remoteFolder, oldFileName);
          } catch (error) {
            console.warn("Failed to delete old sponsor logo:", error.message);
          }
        }

        // Upload new logo
        logoUrl = await uploadToCpanel(
          logoFile.path,
          remoteFolder,
          logoFile.originalname,
        );
      }

      // Remove temporary file
      if (fs.existsSync(logoFile.path)) {
        fs.unlinkSync(logoFile.path);
      }
    }

    await sponsor.update({
      name,
      email,
      phone,
      address1,
      address2,
      city,
      state,
      country,
      company,
      website,
      logo: logoUrl,
      description,
      status: status || sponsor.status,
    });

    return res.status(200).json({
      message: "Sponsor updated successfully",
      data: sponsor,
    });
  } catch (error) {
    console.error("Update Sponsor Error:", error);

    return res.status(500).json({
      message: "Failed to update sponsor",
      error: error.message,
    });
  }
};

// Update Sponsor Status
exports.updateSponsorStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        message: "Invalid sponsor status",
      });
    }

    const sponsor = await Sponsor.findByPk(id);

    if (!sponsor) {
      return res.status(404).json({
        message: "Sponsor not found",
      });
    }

    sponsor.status = status;

    await sponsor.save();

    return res.status(200).json({
      message: "Sponsor status updated successfully",
      data: sponsor,
    });
  } catch (error) {
    console.error("Update Sponsor Status Error:", error);

    return res.status(500).json({
      message: "Failed to update sponsor status",
      error: error.message,
    });
  }
};

// Delete Sponsor
exports.deleteSponsor = async (req, res) => {
  try {
    const { id } = req.params;

    const sponsor = await Sponsor.findByPk(id);

    if (!sponsor) {
      return res.status(404).json({
        message: "Sponsor not found",
      });
    }

    // Don't allow deleting a sponsor with an active sponsorship
    const activeSponsorship = await Sponsorship.findOne({
      where: {
        sponsor_id: id,
        status: "active",
      },
    });

    if (activeSponsorship) {
      return res.status(400).json({
        message: "Cannot delete sponsor with an active sponsorship",
      });
    }

    // Delete sponsor logo from cPanel
    if (sponsor.logo) {
      const remoteFolder = "sponsors/logos";
      const fileName = path.basename(sponsor.logo);

      try {
        await deleteFromCpanel(remoteFolder, fileName);
      } catch (error) {
        console.warn("Failed to delete sponsor logo:", error.message);
      }
    }

    // Soft delete sponsor
    await sponsor.destroy();

    return res.status(200).json({
      message: "Sponsor deleted successfully",
    });
  } catch (error) {
    console.error("Delete Sponsor Error:", error);

    return res.status(500).json({
      message: "Failed to delete sponsor",
      error: error.message,
    });
  }
};
