const { Op } = require("sequelize");
const db = require("../models");
const pagination = require("../utils/pagination");
const { RadioPackage, RadioPackageDuration, RadioTax, RadioPackageTax } = db;

const packageTaxInclude = () => ({
  model: RadioTax,
  as: "taxes",
  through: { attributes: [] },
});

const packageDurationInclude = () => ({
  model: RadioPackageDuration,
  as: "durations",
  separate: true,
  required: false,
  where: { is_active: true },
  order: [["display_order", "ASC"]],
});

const createDurationRecords = (radioPackageId, durations) =>
  durations.map((duration, index) => ({
    radio_package_id: radioPackageId,
    title: duration.title.trim(),
    price: duration.price,
    features: duration.features,
    display_order: index + 1,
  }));

const isValidPrice = (price) =>
  price !== null &&
  price !== undefined &&
  String(price).trim() !== "" &&
  Number.isFinite(Number(price)) &&
  Number(price) >= 0;

const isValidTime = (time) =>
  typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

const isValidDurationTitle = (title) =>
  typeof title === "string" && title.trim().length > 0;

const isValidDurations = (durations) =>
  Array.isArray(durations) &&
  durations.every(
    (duration) =>
      duration &&
      isValidDurationTitle(duration.title) &&
      isValidPrice(duration.price) &&
      Array.isArray(duration.features) &&
      duration.features.every(
        (feature) =>
          feature &&
          typeof feature.title === "string" &&
          feature.title.trim().length > 0 &&
          isValidTime(feature.start_time) &&
          isValidTime(feature.end_time) &&
          Number.isSafeInteger(feature.spots_per_day) &&
          feature.spots_per_day >= 0,
      ),
  );

const isValidCurrency = (currency) =>
  typeof currency === "string" && /^[A-Za-z]{3}$/.test(currency);

const isValidTaxIds = (taxIds) =>
  Array.isArray(taxIds) &&
  taxIds.every((id) => Number.isSafeInteger(id) && id > 0) &&
  new Set(taxIds).size === taxIds.length;

const hasActiveTaxes = async (taxIds, transaction) => {
  if (taxIds.length === 0) return true;

  const count = await RadioTax.count({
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
      contact_us = false,
      durations,
      currency = "CHF",
      status = "inactive",
      display_order = 1,
      tax_ids = [],
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: "A non-empty title is required" });
    }

    if (typeof contact_us !== "boolean") {
      return res.status(400).json({ message: "contact_us must be a boolean" });
    }

    if (!isValidDurations(durations)) {
      return res.status(400).json({
        message:
          "Each duration must have a non-empty title, a valid non-negative price, and valid features",
      });
    }

    if (!isValidCurrency(currency)) {
      return res
        .status(400)
        .json({ message: "A valid 3-letter currency is required" });
    }

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({ message: "Valid status is required" });
    }

    if (!Number.isSafeInteger(display_order) || display_order < 1) {
      return res
        .status(400)
        .json({ message: "Display order must be a positive integer" });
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
        message: "One or more selected radio taxes are missing or inactive",
      });
    }

    const radioPackage = await RadioPackage.create(
      {
        title: String(title).trim(),
        subtitle,
        description,
        contact_us,
        currency: currency.toUpperCase(),
        status,
        display_order,
      },
      { transaction },
    );

    if (durations.length > 0) {
      await RadioPackageDuration.bulkCreate(
        createDurationRecords(radioPackage.id, durations),
        { transaction },
      );
    }

    if (tax_ids.length > 0) {
      await RadioPackageTax.bulkCreate(
        tax_ids.map((radio_tax_id) => ({
          radio_package_id: radioPackage.id,
          radio_tax_id,
        })),
        { transaction },
      );
    }

    const packageWithTaxes = await RadioPackage.findByPk(radioPackage.id, {
      include: [packageTaxInclude(), packageDurationInclude()],
      transaction,
    });

    await transaction.commit();

    return res.status(201).json({
      message: "Radio package created successfully",
      data: packageWithTaxes,
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

    return res.status(500).json({
      message: "Error creating radio package",
      error: error.message,
    });
  }
};

exports.getAllPackages = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
    const where = {};

    if (req.query.status) {
      where.status = req.query.status;
    }

    if (req.query.search) {
      where[Op.or] = [
        { title: { [Op.like]: `%${req.query.search}%` } },
        { subtitle: { [Op.like]: `%${req.query.search}%` } },
        { description: { [Op.like]: `%${req.query.search}%` } },
      ];
    }

    const result = await pagination(RadioPackage, {
      page,
      limit,
      where,
      order: [["display_order", "ASC"]],
      include: [packageTaxInclude(), packageDurationInclude()],
    });

    return res.status(200).json({
      message: "Radio packages fetched successfully",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch radio packages",
      error: error.message,
    });
  }
};

exports.getPackageById = async (req, res) => {
  try {
    const radioPackage = await RadioPackage.findByPk(req.params.id, {
      include: [packageTaxInclude(), packageDurationInclude()],
    });

    if (!radioPackage) {
      return res.status(404).json({ message: "Radio package not found" });
    }

    return res.status(200).json({
      message: "Radio package fetched successfully",
      data: radioPackage,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch radio package",
      error: error.message,
    });
  }
};

exports.updatePackage = async (req, res) => {
  let transaction;

  try {
    transaction = await db.sequelize.transaction();
    const radioPackage = await RadioPackage.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!radioPackage) {
      await transaction.rollback();
      return res.status(404).json({ message: "Radio package not found" });
    }

    const {
      title,
      subtitle,
      description,
      contact_us,
      durations,
      currency,
      status,
      display_order,
      tax_ids,
    } = req.body;

    if (title !== undefined && (!title || !String(title).trim())) {
      await transaction.rollback();
      return res.status(400).json({ message: "Title cannot be empty" });
    }

    if (contact_us !== undefined && typeof contact_us !== "boolean") {
      await transaction.rollback();
      return res.status(400).json({ message: "contact_us must be a boolean" });
    }

    if (durations !== undefined && !isValidDurations(durations)) {
      await transaction.rollback();
      return res.status(400).json({
        message:
          "Each duration must have a non-empty title, a valid non-negative price, and valid features",
      });
    }

    if (currency !== undefined && !isValidCurrency(currency)) {
      await transaction.rollback();
      return res
        .status(400)
        .json({ message: "A valid 3-letter currency is required" });
    }

    if (status !== undefined && !["active", "inactive"].includes(status)) {
      await transaction.rollback();
      return res.status(400).json({ message: "Valid status is required" });
    }

    if (
      display_order !== undefined &&
      (!Number.isSafeInteger(display_order) || display_order < 1)
    ) {
      await transaction.rollback();
      return res
        .status(400)
        .json({ message: "Display order must be a positive integer" });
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
        message: "One or more selected radio taxes are missing or inactive",
      });
    }

    if (title !== undefined) radioPackage.title = String(title).trim();
    if (subtitle !== undefined) radioPackage.subtitle = subtitle;
    if (description !== undefined) radioPackage.description = description;
    if (contact_us !== undefined) radioPackage.contact_us = contact_us;
    if (currency !== undefined) radioPackage.currency = currency.toUpperCase();
    if (status !== undefined) radioPackage.status = status;
    if (display_order !== undefined) {
      radioPackage.display_order = display_order;
    }

    await radioPackage.save({ transaction });

    if (durations !== undefined) {
      await RadioPackageDuration.update(
        { is_active: false },
        {
          where: { radio_package_id: radioPackage.id, is_active: true },
          transaction,
        },
      );

      if (durations.length > 0) {
        await RadioPackageDuration.bulkCreate(
          createDurationRecords(radioPackage.id, durations),
          { transaction },
        );
      }
    }

    if (tax_ids !== undefined) {
      await RadioPackageTax.destroy({
        where: { radio_package_id: radioPackage.id },
        transaction,
      });

      if (tax_ids.length > 0) {
        await RadioPackageTax.bulkCreate(
          tax_ids.map((radio_tax_id) => ({
            radio_package_id: radioPackage.id,
            radio_tax_id,
          })),
          { transaction },
        );
      }
    }

    const packageWithTaxes = await RadioPackage.findByPk(radioPackage.id, {
      include: [packageTaxInclude(), packageDurationInclude()],
      transaction,
    });

    await transaction.commit();

    return res.status(200).json({
      message: "Radio package updated successfully",
      data: packageWithTaxes,
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

    return res.status(500).json({
      message: "Error updating radio package",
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

    const radioPackage = await RadioPackage.findByPk(req.params.id);

    if (!radioPackage) {
      return res.status(404).json({ message: "Radio package not found" });
    }

    radioPackage.status = status;
    await radioPackage.save();

    return res.status(200).json({
      message: "Radio package status updated successfully",
      data: radioPackage,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error updating radio package status",
      error: error.message,
    });
  }
};

exports.deletePackage = async (req, res) => {
  try {
    const radioPackage = await RadioPackage.findByPk(req.params.id);

    if (!radioPackage) {
      return res.status(404).json({ message: "Radio package not found" });
    }

    await radioPackage.destroy();

    return res
      .status(200)
      .json({ message: "Radio package deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Error deleting radio package",
      error: error.message,
    });
  }
};
