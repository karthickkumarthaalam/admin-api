const { DonationValue } = require("../models");

exports.createDonationValue = async (req, res) => {
  try {
    const {
      amount,
      currency = "CHF",
      description,
      is_custom = false,
      status = "active",
      display_order = 0,
    } = req.body;

    if (!is_custom && (!amount || Number(amount) <= 0)) {
      return res.status(400).json({
        success: false,
        message: "Donation amount is required and must be greater than 0",
      });
    }

    const donationValue = await DonationValue.create({
      amount: is_custom ? 0 : amount,
      currency,
      description,
      is_custom,
      status,
      display_order,
    });

    return res.status(201).json({
      success: true,
      message: "Donation value created successfully",
      data: donationValue,
    });
  } catch (error) {
    console.error("Create Donation Value Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create donation value",
      error: error.message,
    });
  }
};

exports.getDonationValues = async (req, res) => {
  try {
    const donationValues = await DonationValue.findAll({
      order: [
        ["display_order", "ASC"],
        ["amount", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      data: donationValues,
    });
  } catch (error) {
    console.error("Get Donation Values Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch donation values",
      error: error.message,
    });
  }
};

exports.getActiveDonationValues = async (req, res) => {
  try {
    const donationValues = await DonationValue.findAll({
      where: {
        status: "active",
      },
      order: [
        ["display_order", "ASC"],
        ["amount", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      data: donationValues,
    });
  } catch (error) {
    console.error("Get Active Donation Values Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch donation values",
      error: error.message,
    });
  }
};

exports.getDonationValueById = async (req, res) => {
  try {
    const { id } = req.params;

    const donationValue = await DonationValue.findByPk(id);

    if (!donationValue) {
      return res.status(404).json({
        success: false,
        message: "Donation value not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: donationValue,
    });
  } catch (error) {
    console.error("Get Donation Value By ID Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch donation value",
      error: error.message,
    });
  }
};

exports.updateDonationStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const donationValue = await DonationValue.findByPk(id);

    if (!donationValue) {
      return res.status(404).json({
        success: false,
        message: "Donation Value not found",
      });
    }

    const { status } = req.body;

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status type",
      });
    }

    donationValue.status = status;
    await donationValue.save();

    return res.status(200).json({
      success: true,
      message: "Donation Value status updated",
    });
  } catch (error) {
    console.error("Failed to update donation Status", error);

    res.status(500).json({
      success: false,
      message: "Failed to update donation status",
      error: error.message,
    });
  }
};

exports.updateDonationValue = async (req, res) => {
  try {
    const { id } = req.params;

    const donationValue = await DonationValue.findByPk(id);

    if (!donationValue) {
      return res.status(404).json({
        success: false,
        message: "Donation value not found",
      });
    }

    const { amount, currency, description, is_custom, status, display_order } =
      req.body;

    const customValue =
      is_custom !== undefined ? is_custom : donationValue.is_custom;

    if (!customValue && amount !== undefined && Number(amount) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Donation amount must be greater than 0",
      });
    }

    await donationValue.update({
      amount: customValue ? 0 : amount,
      currency,
      description,
      is_custom,
      status,
      display_order,
    });

    return res.status(200).json({
      success: true,
      message: "Donation value updated successfully",
      data: donationValue,
    });
  } catch (error) {
    console.error("Update Donation Value Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update donation value",
      error: error.message,
    });
  }
};

exports.deleteDonationValue = async (req, res) => {
  try {
    const { id } = req.params;

    const donationValue = await DonationValue.findByPk(id);

    if (!donationValue) {
      return res.status(404).json({
        success: false,
        message: "Donation value not found",
      });
    }

    await donationValue.update({
      status: "inactive",
    });

    return res.status(200).json({
      success: true,
      message: "Donation value disabled successfully",
    });
  } catch (error) {
    console.error("Delete Donation Value Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete donation value",
      error: error.message,
    });
  }
};
