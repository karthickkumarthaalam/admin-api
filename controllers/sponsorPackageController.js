const { Op } = require("sequelize");
const db = require("../models");
const slugify = require("../utils/slugify");
const pagination = require("../utils/pagination");
const { SponsorPackage, SponsorBenefit, SponsorPackageBenefit } = db;

exports.createPackage = async (req, res) => {
  const transaction = await db.sequelize.transaction();
  try {
    const {
      name,
      description,
      monthly_price,
      yearly_price,
      currency = "CHF",
      status = "inactive",
      display_order = 1,
      benefits = [],
    } = req.body;

    if (!name || monthly_price == null || yearly_price == null) {
      await transaction.rollback();
      return res.status(400).json({
        message: "Name, monthly price and yearly price are required",
      });
    }

    const slug = slugify(name);

    const exisitingPackage = await SponsorPackage.findOne({
      where: {
        slug,
      },
      transaction,
    });

    if (exisitingPackage) {
      await transaction.rollback();

      return res.status(409).json({
        message: "A package with this name already exists",
      });
    }

    if (benefits.length > 0) {
      const benefitIds = benefits.map((benefit) => benefit.benefit_id);

      const existingBenefits = await SponsorBenefit.findAll({
        where: {
          id: {
            [Op.in]: benefitIds,
          },
          status: "active",
        },
        transaction,
      });

      if (existingBenefits.length !== benefitIds.length) {
        await transaction.rollback();

        return res.status(400).json({
          message: "One or more selected benefits are invalid",
        });
      }
    }

    const sponsorPackage = await SponsorPackage.create(
      {
        name,
        slug,
        description,
        monthly_price,
        yearly_price,
        currency,
        status,
        display_order,
      },
      { transaction },
    );

    if (benefits.length > 0) {
      const packageBenefits = benefits.map((benefit, index) => ({
        sponsor_package_id: sponsorPackage.id,
        benefit_id: benefit.benefit_id,
        value: benefit.value ?? null,
        display_order: benefit.display_order ?? index + 1,
      }));

      await SponsorPackageBenefit.bulkCreate(packageBenefits, {
        transaction,
      });
    }

    await transaction.commit();

    return res.status(201).json({
      message: "Package created successfully",
    });
  } catch (error) {
    await transaction.rollback();

    return res.status(500).json({
      message: "Error creating package",
      error: error.message,
    });
  }
};

exports.getAllPackages = async (req, res) => {
  try {
    const page = parseInt(req.query.page || 1, 10);
    const limit = parseInt(req.query.limit || 10, 10);

    const whereCondition = {};

    if (req.query.status) {
      whereCondition.status = req.query.status;
    }

    if (req.query.search) {
      whereCondition[Op.or] = [
        {
          name: {
            [Op.like]: `%${req.query.search}%`,
          },
        },
        {
          description: {
            [Op.like]: `%${req.query.search}%`,
          },
        },
      ];
    }

    const result = await pagination(SponsorPackage, {
      page,
      limit,
      where: whereCondition,
      include: [
        {
          model: SponsorBenefit,
          as: "benefits",
          through: {
            attributes: ["value", "display_order"],
          },
        },
      ],
      order: [["display_order", "ASC"]],
    });

    return res.status(200).json({
      message: "Packages fetched successfully",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch packages",
      error: error.message,
    });
  }
};

exports.getPackageById = async (req, res) => {
  try {
    const { id } = req.params;
    const sponsorPackage = await SponsorPackage.findByPk(id, {
      include: [
        {
          model: SponsorBenefit,
          as: "benefits",
          through: {
            attributes: ["value", "display_order"],
          },
        },
      ],
    });

    if (!sponsorPackage) {
      return res.status(404).json({
        message: "Package not found",
      });
    }

    return res.status(200).json({
      message: "Package fetched successfully",
      data: sponsorPackage,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch package",
      error: error.message,
    });
  }
};

exports.updatePackage = async (req, res) => {
  const { id } = req.params;

  const transaction = await db.sequelize.transaction();

  try {
    const sponsorPackage = await SponsorPackage.findByPk(id, {
      transaction,
    });

    if (!sponsorPackage) {
      await transaction.rollback();

      return res.status(404).json({
        message: "Package not found",
      });
    }

    const {
      name,
      description,
      monthly_price,
      yearly_price,
      currency,
      status,
      display_order,
      benefits,
    } = req.body;

    sponsorPackage.name = name ?? sponsorPackage.name;
    sponsorPackage.description = description ?? sponsorPackage.description;
    sponsorPackage.monthly_price =
      monthly_price ?? sponsorPackage.monthly_price;
    sponsorPackage.yearly_price = yearly_price ?? sponsorPackage.yearly_price;
    sponsorPackage.currency = currency ?? sponsorPackage.currency;
    sponsorPackage.status = status ?? sponsorPackage.status;
    sponsorPackage.display_order =
      display_order ?? sponsorPackage.display_order;

    if (name) {
      const slug = slugify(name);

      const existingPackage = await SponsorPackage.findOne({
        where: {
          slug,
          id: {
            [Op.ne]: id,
          },
        },
        transaction,
      });

      if (existingPackage) {
        await transaction.rollback();

        return res.status(409).json({
          message: "A package with this name already exists",
        });
      }

      sponsorPackage.slug = slug;
    }

    await sponsorPackage.save({ transaction });

    if (benefits !== undefined) {
      if (benefits.length > 0) {
        const benefitIds = benefits.map((benefit) => benefit.benefit_id);

        const existingBenefits = await SponsorBenefit.findAll({
          where: {
            id: {
              [Op.in]: benefitIds,
            },
            status: "active",
          },
          transaction,
        });

        if (existingBenefits.length !== benefitIds.length) {
          await transaction.rollback();

          return res.status(400).json({
            message: "One or more selected benefits are invalid",
          });
        }
      }

      await SponsorPackageBenefit.destroy({
        where: {
          sponsor_package_id: id,
        },
        transaction,
      });

      if (benefits.length > 0) {
        const packageBenefits = benefits.map((benefit, index) => ({
          sponsor_package_id: id,
          benefit_id: benefit.benefit_id,
          value: benefit.value ?? null,
          display_order: benefit.display_order ?? index + 1,
        }));

        await SponsorPackageBenefit.bulkCreate(packageBenefits, {
          transaction,
        });
      }
    }

    await transaction.commit();

    return res.status(200).json({
      message: "Package updated successfully",
    });
  } catch (error) {
    await transaction.rollback();

    return res.status(500).json({
      message: "Error updating package",
      error: error.message,
    });
  }
};

exports.updatePackageStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !["active", "inactive"].includes(status)) {
      return res.status(400).json({
        message: "Valid status is required",
      });
    }

    const sponsorPackage = await SponsorPackage.findByPk(id);

    if (!sponsorPackage) {
      return res.status(404).json({
        message: "Package not found",
      });
    }

    sponsorPackage.status = status;

    await sponsorPackage.save();

    return res.status(200).json({
      message: "Package status updated successfully",
      data: sponsorPackage,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error updating package status",
      error: error.message,
    });
  }
};

exports.deletePackage = async (req, res) => {
  try {
    const { id } = req.params;

    const sponsorPackage = await SponsorPackage.findByPk(id);

    if (!sponsorPackage) {
      return res.status(404).json({
        message: "Package not found",
      });
    }

    await sponsorPackage.destroy();

    res.status(200).json({
      message: "Package deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error deleting package",
      error: error.message,
    });
  }
};
