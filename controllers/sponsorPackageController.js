const { Op } = require("sequelize");
const db = require("../models");
const pagination = require("../utils/pagination");
const { SponsorPackage } = db;

const isValidFeatures = (features) =>
  Array.isArray(features) &&
  features.every(
    (feature) => typeof feature === "string" && feature.trim().length > 0,
  );

const isValidPrice = (price) =>
  price !== null &&
  price !== undefined &&
  String(price).trim() !== "" &&
  Number.isFinite(Number(price)) &&
  Number(price) >= 0;

exports.createPackage = async (req, res) => {
  try {
    const {
      title,
      subtitle = null,
      description = null,
      price,
      contact_us = false,
      currency = "CHF",
      status = "inactive",
      display_order = 1,
      features = [],
    } = req.body;

    if (!title || !String(title).trim() || !isValidPrice(price)) {
      return res.status(400).json({
        message: "Title and a valid price are required",
      });
    }

    if (!isValidFeatures(features)) {
      return res.status(400).json({
        message: "Features must be an array of non-empty strings",
      });
    }

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({ message: "Valid status is required" });
    }

    const sponsorPackage = await SponsorPackage.create({
      title: String(title).trim(),
      subtitle,
      description,
      price,
      contact_us,
      currency,
      status,
      display_order,
      features,
    });

    return res.status(201).json({
      message: "Package created successfully",
      data: sponsorPackage,
    });
  } catch (error) {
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
        { title: { [Op.like]: `%${req.query.search}%` } },
        { subtitle: { [Op.like]: `%${req.query.search}%` } },
        { description: { [Op.like]: `%${req.query.search}%` } },
      ];
    }

    const result = await pagination(SponsorPackage, {
      page,
      limit,
      where: whereCondition,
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
    const sponsorPackage = await SponsorPackage.findByPk(req.params.id);

    if (!sponsorPackage) {
      return res.status(404).json({ message: "Package not found" });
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
  try {
    const sponsorPackage = await SponsorPackage.findByPk(req.params.id);

    if (!sponsorPackage) {
      return res.status(404).json({ message: "Package not found" });
    }

    const {
      title,
      subtitle,
      description,
      price,
      contact_us,
      currency,
      status,
      display_order,
      features,
    } = req.body;

    if (title !== undefined && (!String(title).trim() || title === null)) {
      return res.status(400).json({ message: "Title cannot be empty" });
    }

    if (price !== undefined && !isValidPrice(price)) {
      return res.status(400).json({ message: "A valid price is required" });
    }

    if (features !== undefined && !isValidFeatures(features)) {
      return res.status(400).json({
        message: "Features must be an array of non-empty strings",
      });
    }

    if (status !== undefined && !["active", "inactive"].includes(status)) {
      return res.status(400).json({ message: "Valid status is required" });
    }

    if (title !== undefined) sponsorPackage.title = String(title).trim();
    if (subtitle !== undefined) sponsorPackage.subtitle = subtitle;
    if (description !== undefined) sponsorPackage.description = description;
    if (price !== undefined) sponsorPackage.price = price;
    if (contact_us !== undefined) sponsorPackage.contact_us = contact_us;
    if (currency !== undefined) sponsorPackage.currency = currency;
    if (status !== undefined) sponsorPackage.status = status;
    if (display_order !== undefined)
      sponsorPackage.display_order = display_order;
    if (features !== undefined) sponsorPackage.features = features;

    await sponsorPackage.save();

    return res.status(200).json({
      message: "Package updated successfully",
      data: sponsorPackage,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error updating package",
      error: error.message,
    });
  }
};

exports.updatePackageStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({ message: "Valid status is required" });
    }

    const sponsorPackage = await SponsorPackage.findByPk(req.params.id);

    if (!sponsorPackage) {
      return res.status(404).json({ message: "Package not found" });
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
    const sponsorPackage = await SponsorPackage.findByPk(req.params.id);

    if (!sponsorPackage) {
      return res.status(404).json({ message: "Package not found" });
    }

    await sponsorPackage.destroy();

    return res.status(200).json({ message: "Package deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Error deleting package",
      error: error.message,
    });
  }
};
