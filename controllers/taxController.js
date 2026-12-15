const { Op } = require("sequelize");
const db = require("../models");
const pagination = require("../utils/pagination");
const { Tax } = db;

const isValidTaxPercentage = (value) =>
  value !== null &&
  value !== undefined &&
  String(value).trim() !== "" &&
  Number.isFinite(Number(value)) &&
  Number(value) >= 0 &&
  Number(value) <= 100;

exports.createTax = async (req, res) => {
  try {
    const { tax_name, tax_percentage, is_active = true } = req.body;
    const taxName = typeof tax_name === "string" ? tax_name.trim() : "";

    if (!taxName || !isValidTaxPercentage(tax_percentage)) {
      return res.status(400).json({
        message: "Tax name and a percentage between 0 and 100 are required",
      });
    }
    if (typeof is_active !== "boolean") {
      return res.status(400).json({ message: "Invalid active status" });
    }

    const tax = await Tax.create({
      tax_name: taxName,
      tax_percentage,
      is_active,
    });

    return res.status(201).json({
      message: "Tax created successfully",
      data: tax,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to create tax",
      error: error.message,
    });
  }
};

exports.getAllTaxes = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const where = {};

    if (req.query.is_active !== undefined) {
      if (!["true", "false"].includes(req.query.is_active)) {
        return res.status(400).json({ message: "Invalid active status filter" });
      }
      where.is_active = req.query.is_active === "true";
    }

    if (req.query.search) {
      where[Op.or] = [
        { tax_name: { [Op.like]: `%${String(req.query.search).trim()}%` } },
      ];
    }

    const result = await pagination(Tax, {
      page,
      limit,
      where,
      order: [["id", "DESC"]],
    });

    return res.status(200).json({
      message: "Taxes fetched successfully",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch taxes",
      error: error.message,
    });
  }
};

exports.getTaxById = async (req, res) => {
  try {
    const tax = await Tax.findByPk(req.params.id);
    if (!tax) return res.status(404).json({ message: "Tax not found" });

    return res.status(200).json({
      message: "Tax fetched successfully",
      data: tax,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch tax",
      error: error.message,
    });
  }
};

exports.updateTax = async (req, res) => {
  try {
    const tax = await Tax.findByPk(req.params.id);
    if (!tax) return res.status(404).json({ message: "Tax not found" });

    const { tax_name, tax_percentage, is_active } = req.body;
    if (tax_name !== undefined && (typeof tax_name !== "string" || !tax_name.trim())) {
      return res.status(400).json({ message: "Tax name cannot be empty" });
    }
    if (tax_percentage !== undefined && !isValidTaxPercentage(tax_percentage)) {
      return res.status(400).json({
        message: "Tax percentage must be between 0 and 100",
      });
    }
    if (is_active !== undefined && typeof is_active !== "boolean") {
      return res.status(400).json({ message: "Invalid active status" });
    }
    if (
      tax_name === undefined &&
      tax_percentage === undefined &&
      is_active === undefined
    ) {
      return res.status(400).json({ message: "No tax fields were provided" });
    }

    if (tax_name !== undefined) tax.tax_name = tax_name.trim();
    if (tax_percentage !== undefined) tax.tax_percentage = tax_percentage;
    if (is_active !== undefined) tax.is_active = is_active;
    await tax.save();

    return res.status(200).json({
      message: "Tax updated successfully",
      data: tax,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to update tax",
      error: error.message,
    });
  }
};

exports.deleteTax = async (req, res) => {
  try {
    const tax = await Tax.findByPk(req.params.id);
    if (!tax) return res.status(404).json({ message: "Tax not found" });

    await tax.destroy();
    return res.status(200).json({ message: "Tax deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete tax",
      error: error.message,
    });
  }
};

exports.toggleTaxStatus = async (req, res) => {
  try {
    const tax = await Tax.findByPk(req.params.id);
    if (!tax) return res.status(404).json({ message: "Tax not found" });

    tax.is_active = !tax.is_active;
    await tax.save();
    return res.status(200).json({
      message: `Tax ${tax.is_active ? "activated" : "deactivated"} successfully`,
      data: tax,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to update tax status",
      error: error.message,
    });
  }
};
