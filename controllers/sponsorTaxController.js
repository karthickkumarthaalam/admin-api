const { Op } = require("sequelize");
const db = require("../models");
const pagination = require("../utils/pagination");

const { SponsorTax } = db;

const isValidTaxPercentage = (taxPercentage) =>
  taxPercentage !== null &&
  taxPercentage !== undefined &&
  String(taxPercentage).trim() !== "" &&
  Number.isFinite(Number(taxPercentage)) &&
  Number(taxPercentage) >= 0 &&
  Number(taxPercentage) <= 100;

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

    const tax = await SponsorTax.create({
      tax_name: taxName,
      tax_percentage,
      is_active,
    });

    return res.status(201).json({
      message: "Sponsor tax created successfully",
      data: tax,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to create sponsor tax",
      error: error.message,
    });
  }
};

exports.getAllTaxes = async (req, res) => {
  try {
    const page = parseInt(req.query.page || 1, 10);
    const limit = parseInt(req.query.limit || 20, 10);
    const where = {};

    if (req.query.is_active !== undefined) {
      if (!["true", "false"].includes(req.query.is_active)) {
        return res.status(400).json({ message: "Invalid active status filter" });
      }

      where.is_active = req.query.is_active === "true";
    }

    if (req.query.search) {
      where[Op.or] = [
        { tax_name: { [Op.like]: `%${req.query.search}%` } },
      ];
    }

    const result = await pagination(SponsorTax, {
      page,
      limit,
      where,
      order: [["id", "DESC"]],
    });

    return res.status(200).json({
      message: "Sponsor taxes fetched successfully",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch sponsor taxes",
      error: error.message,
    });
  }
};

exports.getTaxById = async (req, res) => {
  try {
    const tax = await SponsorTax.findByPk(req.params.id);

    if (!tax) {
      return res.status(404).json({ message: "Sponsor tax not found" });
    }

    return res.status(200).json({
      message: "Sponsor tax fetched successfully",
      data: tax,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch sponsor tax",
      error: error.message,
    });
  }
};

exports.updateTax = async (req, res) => {
  try {
    const tax = await SponsorTax.findByPk(req.params.id);

    if (!tax) {
      return res.status(404).json({ message: "Sponsor tax not found" });
    }

    const { tax_name, tax_percentage, is_active } = req.body;

    if (
      tax_name !== undefined &&
      (typeof tax_name !== "string" || !tax_name.trim())
    ) {
      return res.status(400).json({ message: "Tax name cannot be empty" });
    }

    if (
      tax_percentage !== undefined &&
      !isValidTaxPercentage(tax_percentage)
    ) {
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
      message: "Sponsor tax updated successfully",
      data: tax,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to update sponsor tax",
      error: error.message,
    });
  }
};

exports.deleteTax = async (req, res) => {
  try {
    const tax = await SponsorTax.findByPk(req.params.id);

    if (!tax) {
      return res.status(404).json({ message: "Sponsor tax not found" });
    }

    await tax.destroy();

    return res.status(200).json({ message: "Sponsor tax deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete sponsor tax",
      error: error.message,
    });
  }
};

exports.toggleTaxStatus = async (req, res) => {
  try {
    const tax = await SponsorTax.findByPk(req.params.id);

    if (!tax) {
      return res.status(404).json({ message: "Sponsor tax not found" });
    }

    tax.is_active = !tax.is_active;
    await tax.save();

    return res.status(200).json({
      message: `Sponsor tax ${tax.is_active ? "activated" : "deactivated"} successfully`,
      data: tax,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to update sponsor tax status",
      error: error.message,
    });
  }
};
