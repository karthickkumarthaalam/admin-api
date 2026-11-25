const { Op } = require("sequelize");
const db = require("../models");
const pagination = require("../utils/pagination");
const { SponsorPackage, SponsorPackageTax, SponsorTax } = db;

const packageTaxInclude = () => ({
  model: SponsorTax,
  as: "taxes",
  through: { attributes: [] },
});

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

const isValidTaxIds = (taxIds) =>
  Array.isArray(taxIds) &&
  taxIds.every((id) => Number.isSafeInteger(id) && id > 0) &&
  new Set(taxIds).size === taxIds.length;

const hasActiveTaxes = async (taxIds, transaction) => {
  if (taxIds.length === 0) return true;

  const count = await SponsorTax.count({
    where: {
      id: { [Op.in]: taxIds },
      is_active: true,
    },
    transaction,
  });

  return count === taxIds.length;
};

exports.createPackage = async (req, res) => {
  let transaction;

  try {
    const {
      title,
      subtitle = null,
      description = null,
      price,
      discounted_amount,
      contact_us = false,
      currency = "CHF",
      status = "inactive",
      display_order = 1,
      features = [],
      tax_ids = [],
    } = req.body;

    const discountedAmount =
      discounted_amount === undefined ? price : discounted_amount;

    if (
      !title ||
      !String(title).trim() ||
      !isValidPrice(price) ||
      !isValidPrice(discountedAmount)
    ) {
      return res.status(400).json({
        message:
          "Title, a valid price, and a valid discounted amount are required",
      });
    }

    if (Number(discountedAmount) > Number(price)) {
      return res.status(400).json({
        message: "Discounted amount cannot exceed the actual price",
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

    if (!isValidTaxIds(tax_ids)) {
      return res.status(400).json({
        message: "Tax IDs must be an array of unique positive integers",
      });
    }

    transaction = await db.sequelize.transaction();

    if (!(await hasActiveTaxes(tax_ids, transaction))) {
      await transaction.rollback();
      return res.status(400).json({
        message: "One or more selected sponsor taxes are missing or inactive",
      });
    }

    const sponsorPackage = await SponsorPackage.create(
      {
        title: String(title).trim(),
        subtitle,
        description,
        price,
        discounted_amount: discountedAmount,
        contact_us,
        currency,
        status,
        display_order,
        features,
      },
      { transaction },
    );

    if (tax_ids.length > 0) {
      await SponsorPackageTax.bulkCreate(
        tax_ids.map((sponsor_tax_id) => ({
          sponsor_package_id: sponsorPackage.id,
          sponsor_tax_id,
        })),
        { transaction },
      );
    }

    const packageWithTaxes = await SponsorPackage.findByPk(sponsorPackage.id, {
      include: [packageTaxInclude()],
      transaction,
    });

    await transaction.commit();

    return res.status(201).json({
      message: "Package created successfully",
      data: packageWithTaxes,
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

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
      include: [packageTaxInclude()],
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
    const sponsorPackage = await SponsorPackage.findByPk(req.params.id, {
      include: [packageTaxInclude()],
    });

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
  let transaction;

  try {
    transaction = await db.sequelize.transaction();
    const sponsorPackage = await SponsorPackage.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!sponsorPackage) {
      await transaction.rollback();
      return res.status(404).json({ message: "Package not found" });
    }

    const {
      title,
      subtitle,
      description,
      price,
      discounted_amount,
      contact_us,
      currency,
      status,
      display_order,
      features,
      tax_ids,
    } = req.body;

    if (title !== undefined && (!String(title).trim() || title === null)) {
      await transaction.rollback();
      return res.status(400).json({ message: "Title cannot be empty" });
    }

    const nextPrice = price === undefined ? sponsorPackage.price : price;
    let nextDiscountedAmount = sponsorPackage.discounted_amount;
    if (price !== undefined && discounted_amount === undefined) {
      nextDiscountedAmount = price;
    } else if (discounted_amount !== undefined) {
      nextDiscountedAmount = discounted_amount;
    }

    if (
      (price !== undefined && !isValidPrice(price)) ||
      (discounted_amount !== undefined && !isValidPrice(discounted_amount)) ||
      Number(nextDiscountedAmount) > Number(nextPrice)
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message:
          "A valid price and discounted amount are required, and discounted amount cannot exceed price",
      });
    }

    if (features !== undefined && !isValidFeatures(features)) {
      await transaction.rollback();
      return res.status(400).json({
        message: "Features must be an array of non-empty strings",
      });
    }

    if (status !== undefined && !["active", "inactive"].includes(status)) {
      await transaction.rollback();
      return res.status(400).json({ message: "Valid status is required" });
    }

    if (tax_ids !== undefined && !isValidTaxIds(tax_ids)) {
      await transaction.rollback();
      return res.status(400).json({
        message: "Tax IDs must be an array of unique positive integers",
      });
    }

    if (
      tax_ids !== undefined &&
      !(await hasActiveTaxes(tax_ids, transaction))
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message: "One or more selected sponsor taxes are missing or inactive",
      });
    }

    if (title !== undefined) sponsorPackage.title = String(title).trim();
    if (subtitle !== undefined) sponsorPackage.subtitle = subtitle;
    if (description !== undefined) sponsorPackage.description = description;
    if (price !== undefined) sponsorPackage.price = price;
    if (discounted_amount !== undefined || price !== undefined) {
      sponsorPackage.discounted_amount = nextDiscountedAmount;
    }
    if (contact_us !== undefined) sponsorPackage.contact_us = contact_us;
    if (currency !== undefined) sponsorPackage.currency = currency;
    if (status !== undefined) sponsorPackage.status = status;
    if (display_order !== undefined)
      sponsorPackage.display_order = display_order;
    if (features !== undefined) sponsorPackage.features = features;

    await sponsorPackage.save({ transaction });

    if (tax_ids !== undefined) {
      await SponsorPackageTax.destroy({
        where: { sponsor_package_id: sponsorPackage.id },
        transaction,
      });

      if (tax_ids.length > 0) {
        await SponsorPackageTax.bulkCreate(
          tax_ids.map((sponsor_tax_id) => ({
            sponsor_package_id: sponsorPackage.id,
            sponsor_tax_id,
          })),
          { transaction },
        );
      }
    }

    const packageWithTaxes = await SponsorPackage.findByPk(sponsorPackage.id, {
      include: [packageTaxInclude()],
      transaction,
    });

    await transaction.commit();

    return res.status(200).json({
      message: "Package updated successfully",
      data: packageWithTaxes,
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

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
