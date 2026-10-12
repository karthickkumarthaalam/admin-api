const { Op } = require("sequelize");
const db = require("../models");
const slugify = require("../utils/slugify");
const pagination = require("../utils/pagination");

const { SponsorBenefit } = db;

exports.createBenefit = async (req, res) => {
  try {
    const {
      name,
      description,
      type,
      status = "active",
      display_order = 1,
    } = req.body;

    if (!name || !type) {
      return res.status(400).json({
        message: "Name and type are required",
      });
    }

    const slug = slugify(name);

    const existingBenefit = await SponsorBenefit.findOne({
      where: { slug },
    });

    if (existingBenefit) {
      return res.status(409).json({
        message: "A benefit with this name already exists",
      });
    }

    const benefit = await SponsorBenefit.create({
      name,
      slug,
      description,
      type,
      status,
      display_order,
    });

    return res.status(201).json({
      message: "Benefit created successfully",
      data: benefit,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error creating benefit",
      error: error.message,
    });
  }
};

exports.getAllBenefits = async (req, res) => {
  try {
    const page = parseInt(req.query.page || 1, 10);
    const limit = parseInt(req.query.limit || 10, 10);

    const whereCondition = {};

    if (req.query.status) {
      whereCondition.status = req.query.status;
    }

    if (req.query.type) {
      whereCondition.type = req.query.type;
    }

    if (req.query.search) {
      whereCondition[Op.or] = [
        {
          name: {
            [Op.like]: `%${req.query.search}%`,
          },
        },
      ];
    }

    const result = await pagination(SponsorBenefit, {
      page,
      limit,
      where: whereCondition,
      order: [["display_order", "ASC"]],
    });

    return res.status(200).json({
      message: "Benefits fetched successfully",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch benefits",
      error: error.message,
    });
  }
};

exports.getBenefitById = async (req, res) => {
  try {
    const { id } = req.params;

    const benefit = await SponsorBenefit.findByPk(id);

    if (!benefit) {
      return res.status(404).json({
        message: "Benefit not found",
      });
    }

    return res.status(200).json({
      message: "Benefit fetched successfully",
      data: benefit,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch benefit",
      error: error.message,
    });
  }
};

exports.updateBenefit = async (req, res) => {
  const { id } = req.params;

  try {
    const benefit = await SponsorBenefit.findByPk(id);

    if (!benefit) {
      return res.status(404).json({
        message: "Benefit not found",
      });
    }

    const { name, description, type, status, display_order } = req.body;

    if (name) {
      const slug = slugify(name);

      const existingBenefit = await SponsorBenefit.findOne({
        where: {
          slug,
          id: {
            [Op.ne]: id,
          },
        },
      });

      if (existingBenefit) {
        return res.status(409).json({
          message: "A benefit with this name already exists",
        });
      }

      benefit.name = name;
      benefit.slug = slug;
    }

    benefit.description = description ?? benefit.description;
    benefit.type = type ?? benefit.type;
    benefit.status = status ?? benefit.status;
    benefit.display_order = display_order ?? benefit.display_order;

    await benefit.save();

    return res.status(200).json({
      message: "Benefit updated successfully",
      data: benefit,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error updating benefit",
      error: error.message,
    });
  }
};

exports.updateBenefitStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !["active", "inactive"].includes(status)) {
      return res.status(400).json({
        message: "Valid status is required",
      });
    }

    const benefit = await SponsorBenefit.findByPk(id);

    if (!benefit) {
      return res.status(404).json({
        message: "Benefit not found",
      });
    }

    benefit.status = status;

    await benefit.save();

    return res.status(200).json({
      message: "Benefit status updated successfully",
      data: benefit,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error updating benefit status",
      error: error.message,
    });
  }
};

exports.deleteBenefit = async (req, res) => {
  try {
    const { id } = req.params;

    const benefit = await SponsorBenefit.findByPk(id);

    if (!benefit) {
      return res.status(404).json({
        message: "Benefit not found",
      });
    }

    await benefit.destroy();

    return res.status(200).json({
      message: "Benefit deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error deleting benefit",
      error: error.message,
    });
  }
};
