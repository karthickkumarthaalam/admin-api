const fs = require("fs");
const path = require("path");
const { Op } = require("sequelize");

const db = require("../models");
const pagination = require("../utils/pagination");
const {
  uploadToCpanel,
  deleteFromCpanel,
} = require("../services/uploadToCpanel");

const { Sponsor, Sponsorship, SponsorPackage } = db;

// Create Sponsor
exports.createSponsor = async (req, res) => {
  try {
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
      status = "active",
    } = req.body;

    if (!name || !email || !phone || !address1 || !country) {
      return res.status(400).json({
        message: "Name, email, phone, address1 and country are required",
      });
    }

    const existingSponsor = await Sponsor.findOne({
      where: {
        [Op.or]: [{ email }, { phone }],
      },
    });

    if (existingSponsor) {
      return res.status(409).json({
        message: "A sponsor with this email or phone already exists",
      });
    }

    const logoFile = req.files?.logo?.[0];

    let logoUrl = null;

    if (logoFile) {
      const remoteFolder = "sponsors/logos";

      logoUrl = await uploadToCpanel(
        logoFile.path,
        remoteFolder,
        logoFile.originalname,
      );

      if (fs.existsSync(logoFile.path)) {
        fs.unlinkSync(logoFile.path);
      }
    }

    const sponsor = await Sponsor.create({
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
      status,
    });

    return res.status(201).json({
      message: "Sponsor created successfully",
      data: sponsor,
    });
  } catch (error) {
    console.error("Create Sponsor Error:", error);

    return res.status(500).json({
      message: "Failed to create sponsor",
      error: error.message,
    });
  }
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
              model: SponsorPackage,
              as: "sponsor_package",
              attributes: ["id", "name", "slug", "currency"],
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
