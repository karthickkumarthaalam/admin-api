const db = require("../models");

const { Members, Sponsor, SponsorPackage, Sponsorship, SponsorshipPayment } =
  db;
const { sendSponsorshipPaymentLinkEmail } = require("../utils/sendEmail");

const SPONSORSHIP_PAYMENT_URL = "https://thaalam.ch";

const toMinorUnits = (value) => {
  if (value === null || value === undefined || String(value).trim() === "") {
    return null;
  }

  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;

  const minorUnits = Math.round(amount * 100);
  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
};

const getSponsorshipTotal = (sponsorship) =>
  toMinorUnits(sponsorship.negotiated_amount ?? sponsorship.amount);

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
    { transaction },
  );
};

exports.createSponsorship = async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const sponsorId = req.params.sponsor_id;
    const { sponsor_package_id, start_date, end_date } = req.body;
    const memberId =
      typeof req.body.member_id === "string" && req.body.member_id.trim()
        ? req.body.member_id.trim()
        : null;
    const amountPaid = toMinorUnits(req.body.amount_paid ?? 0);

    if (
      !sponsor_package_id ||
      (req.body.member_id != null &&
        (memberId === null || memberId.length > 6)) ||
      amountPaid === null ||
      amountPaid < 0 ||
      !isValidDate(start_date) ||
      !isValidDate(end_date) ||
      !isValidDate(req.body.paid_at) ||
      (req.body.payment_method != null &&
        typeof req.body.payment_method !== "string") ||
      (req.body.payment_reference != null &&
        typeof req.body.payment_reference !== "string") ||
      (req.body.reference != null && typeof req.body.reference !== "string")
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message: "Invalid sponsorship or initial payment details",
      });
    }
    if (sponsorId !== null) {
      const sponsor = await Sponsor.findByPk(sponsorId, { transaction });
      if (!sponsor) {
        await transaction.rollback();
        return res.status(404).json({ message: "Sponsor not found" });
      }
    }

    if (memberId) {
      const member = await Members.findOne({
        where: { member_id: memberId },
        attributes: ["member_id"],
        transaction,
      });
      if (!member) {
        await transaction.rollback();
        return res.status(404).json({ message: "Member not found" });
      }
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
    if (totalAmount === null || amountPaid > totalAmount) {
      await transaction.rollback();
      return res.status(400).json({
        message: "Amount paid cannot exceed the sponsor package price",
      });
    }

    const sponsorship = await Sponsorship.create(
      {
        sponsor_id: sponsorId,
        member_id: memberId,
        sponsor_package_id: sponsorPackage.id,
        amount: sponsorPackage.discounted_amount,
        amount_paid: (amountPaid / 100).toFixed(2),
        payment_status: getPaymentStatus(amountPaid, totalAmount),
        currency: sponsorPackage.currency,
        start_date: start_date || new Date().toISOString().slice(0, 10),
        end_date: end_date || null,
        status: "active",
      },
      { transaction },
    );

    const payment = await createInitialPayment(
      sponsorship,
      amountPaid,
      req.body,
      transaction,
    );

    await transaction.commit();

    return res.status(201).json({
      message: "Sponsorship created successfully",
      data: {
        ...sponsorship.toJSON(),
        payments: payment ? [payment] : [],
      },
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    console.error("Create Sponsorship Error:", error);
    return res.status(500).json({
      message: "Failed to create sponsorship",
      error: error.message,
    });
  }
};

exports.getSponsorshipsByMemberId = async (req, res) => {
  try {
    const memberId = req.params.member_id?.trim();

    if (!memberId || memberId.length > 6) {
      return res.status(400).json({
        message: "A valid member ID is required",
      });
    }

    const member = await Members.findOne({
      where: { id: req.user.id, member_id: memberId },
      attributes: ["member_id"],
    });

    if (!member) {
      return res.status(403).json({
        message: "You can only view sponsorships for your own member account",
      });
    }

    const sponsorships = await Sponsorship.findAll({
      where: { member_id: memberId },
      include: [
        {
          model: SponsorPackage,
          as: "sponsor_package",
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

exports.addSponsorshipPayment = async (req, res) => {
  const amountPaid = toMinorUnits(req.body.amount);
  const paidAt = req.body.paid_at ? new Date(req.body.paid_at) : new Date();

  if (
    amountPaid === null ||
    amountPaid <= 0 ||
    !isValidDate(req.body.paid_at) ||
    Number.isNaN(paidAt.getTime()) ||
    (req.body.payment_method != null &&
      typeof req.body.payment_method !== "string") ||
    (req.body.reference != null && typeof req.body.reference !== "string")
  ) {
    return res.status(400).json({ message: "Invalid sponsorship payment" });
  }

  const transaction = await db.sequelize.transaction();

  try {
    const sponsorship = await Sponsorship.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!sponsorship) {
      await transaction.rollback();
      return res.status(404).json({ message: "Sponsorship not found" });
    }

    const totalAmount = getSponsorshipTotal(sponsorship);
    const currentAmountPaid = toMinorUnits(sponsorship.amount_paid);

    if (
      totalAmount === null ||
      currentAmountPaid === null ||
      sponsorship.status === "cancelled" ||
      currentAmountPaid + amountPaid > totalAmount
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message:
          sponsorship.status === "cancelled"
            ? "Cannot record a payment for a cancelled sponsorship"
            : "Payment amount cannot exceed the outstanding balance",
      });
    }

    const payment = await SponsorshipPayment.create(
      {
        sponsorship_id: sponsorship.id,
        amount: (amountPaid / 100).toFixed(2),
        payment_method: req.body.payment_method || null,
        reference: req.body.reference || null,
        paid_at: paidAt,
      },
      { transaction },
    );

    const newAmountPaid = currentAmountPaid + amountPaid;
    sponsorship.amount_paid = (newAmountPaid / 100).toFixed(2);
    sponsorship.payment_status = getPaymentStatus(newAmountPaid, totalAmount);
    await sponsorship.save({ transaction });
    await transaction.commit();

    return res.status(201).json({
      message: "Sponsorship payment recorded successfully",
      data: {
        sponsorship,
        payment,
      },
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    console.error("Add Sponsorship Payment Error:", error);
    return res.status(500).json({
      message: "Failed to record sponsorship payment",
      error: error.message,
    });
  }
};

exports.sendSponsorshipPaymentLink = async (req, res) => {
  const amount = toMinorUnits(req.body.amount);

  if (amount === null || amount <= 0) {
    return res.status(400).json({
      message: "A valid payment amount is required",
    });
  }

  try {
    const sponsorship = await Sponsorship.findByPk(req.params.id, {
      include: [
        {
          model: Sponsor,
          as: "sponsor",
          attributes: ["name", "email"],
        },
      ],
    });

    if (!sponsorship) {
      return res.status(404).json({ message: "Sponsorship not found" });
    }

    if (!sponsorship.sponsor) {
      return res.status(400).json({
        message: "A sponsor must be associated with this sponsorship",
      });
    }

    const totalAmount = getSponsorshipTotal(sponsorship);
    const currentAmountPaid = toMinorUnits(sponsorship.amount_paid);

    if (
      sponsorship.status === "cancelled" ||
      totalAmount === null ||
      currentAmountPaid === null ||
      amount > totalAmount - currentAmountPaid
    ) {
      return res.status(400).json({
        message:
          sponsorship.status === "cancelled"
            ? "Cannot send a payment request for a cancelled sponsorship"
            : "Payment amount cannot exceed the outstanding balance",
      });
    }

    await sendSponsorshipPaymentLinkEmail({
      toEmail: sponsorship.sponsor.email,
      sponsorName: sponsorship.sponsor.name,
      sponsorshipReference: sponsorship.reference_code,
      amount: (amount / 100).toFixed(2),
      currency: sponsorship.currency,
      paymentUrl: SPONSORSHIP_PAYMENT_URL,
    });

    return res.status(200).json({
      message: "Sponsorship payment link sent successfully",
      data: {
        sponsorship_reference: sponsorship.reference_code,
        amount: (amount / 100).toFixed(2),
        currency: sponsorship.currency,
        payment_url: SPONSORSHIP_PAYMENT_URL,
      },
    });
  } catch (error) {
    console.error("Send Sponsorship Payment Link Error:", error);
    return res.status(500).json({
      message: "Failed to send sponsorship payment link",
      error: error.message,
    });
  }
};

exports.updateNegotiatedAmount = async (req, res) => {
  const negotiatedAmount = toMinorUnits(req.body.negotiated_amount);

  if (negotiatedAmount === null || negotiatedAmount < 0) {
    return res.status(400).json({
      message: "A valid negotiated amount is required",
    });
  }

  const transaction = await db.sequelize.transaction();

  try {
    const sponsorship = await Sponsorship.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!sponsorship) {
      await transaction.rollback();
      return res.status(404).json({ message: "Sponsorship not found" });
    }

    const amountPaid = toMinorUnits(sponsorship.amount_paid);
    if (amountPaid === null || negotiatedAmount < amountPaid) {
      await transaction.rollback();
      return res.status(400).json({
        message:
          "Negotiated amount cannot be less than the amount already paid",
      });
    }

    sponsorship.negotiated_amount = (negotiatedAmount / 100).toFixed(2);
    sponsorship.payment_status = getPaymentStatus(amountPaid, negotiatedAmount);
    await sponsorship.save({ transaction });
    await transaction.commit();

    return res.status(200).json({
      message: "Negotiated amount updated successfully",
      data: sponsorship,
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    console.error("Update Negotiated Sponsorship Amount Error:", error);
    return res.status(500).json({
      message: "Failed to update negotiated amount",
      error: error.message,
    });
  }
};

exports.cancelSponsorship = async (req, res) => {
  try {
    const sponsorship = await Sponsorship.findByPk(req.params.id);

    if (!sponsorship) {
      return res.status(404).json({ message: "Sponsorship not found" });
    }

    if (sponsorship.status === "cancelled") {
      return res
        .status(400)
        .json({ message: "Sponsorship is already cancelled" });
    }

    sponsorship.status = "cancelled";
    sponsorship.cancelled_at = new Date();
    await sponsorship.save();

    return res.status(200).json({
      message: "Sponsorship cancelled successfully",
      data: sponsorship,
    });
  } catch (error) {
    console.error("Cancel Sponsorship Error:", error);
    return res.status(500).json({
      message: "Failed to cancel sponsorship",
      error: error.message,
    });
  }
};
