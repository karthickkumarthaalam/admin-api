const db = require("../models");
const fs = require("fs");
const { Op } = require("sequelize");
const moment = require("moment-timezone");

const pagination = require("../utils/pagination");

const {
  uploadToCpanel,
  deleteFromCpanel,
} = require("../services/uploadToCpanel");

const { SpecialShows, SystemUsers } = db;

const auditLogs = require("../controllers/auditLogsController");
const getDiff = require("../utils/getDiff");

const IMAGE_PATH = "specialShows/images";

const cleanupFile = (file) => {
  if (file?.path && fs.existsSync(file.path)) {
    fs.unlinkSync(file.path);
  }
};

const getImageFilename = (imageUrl) => {
  return imageUrl?.split("/").pop();
};

const validateSchedule = (starts_at, ends_at) => {
  if (!starts_at || !ends_at) {
    return "Start date and end date are required.";
  }

  const start = new Date(starts_at);
  const end = new Date(ends_at);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "Invalid date format.";
  }

  if (end <= start) {
    return "End date must be later than start date.";
  }

  return null;
};

exports.createSpecialShow = async (req, res) => {
  const image = req.files?.["image"]?.[0] || null;
  let imageUrl = null;

  try {
    const { title, subtitle, description, rj_id, starts_at, ends_at } =
      req.body;

    if (!title || !rj_id || !starts_at || !ends_at) {
      return res.status(400).json({
        status: "error",
        message: "Title, RJ, Start Date and End Date are required.",
      });
    }

    const scheduleError = validateSchedule(starts_at, ends_at);

    if (scheduleError) {
      return res.status(400).json({
        status: "error",
        message: scheduleError,
      });
    }

    const rj = await SystemUsers.findByPk(rj_id);

    if (!rj) {
      return res.status(404).json({
        status: "error",
        message: "RJ not found.",
      });
    }

    if (image?.path) {
      imageUrl = await uploadToCpanel(
        image.path,
        IMAGE_PATH,
        image.originalname,
      );
    }

    const specialShow = await SpecialShows.create({
      title,
      subtitle,
      description,
      rj_id,
      starts_at,
      ends_at,
      image: imageUrl,
      status: "active",
    });

    await auditLogs({
      entity_type: "Special Show",
      entity_id: specialShow.id,
      action: "create",
      changed_by: req.user.id,
      changes: specialShow.dataValues,
      description: "Special Show created",
    });

    return res.status(201).json({
      status: "success",
      message: "Special Show created successfully.",
      data: specialShow,
    });
  } catch (error) {
    if (imageUrl) {
      try {
        await deleteFromCpanel(IMAGE_PATH, getImageFilename(imageUrl));
      } catch (deleteError) {
        console.log("Uploaded image cleanup failed:", deleteError);
      }
    }

    return res.status(500).json({
      status: "error",
      message: "Failed to create Special Show.",
      error: error.message,
    });
  } finally {
    cleanupFile(image);
  }
};

// Get All Special Shows (Admin with Pagination)
exports.getAllSpecialShows = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;

    const whereCondition = {};

    if (req.query.status) {
      whereCondition.status = req.query.status;
    }

    const result = await pagination(SpecialShows, {
      page,
      limit,
      where: whereCondition,
      include: [
        {
          model: SystemUsers,
          as: "system_users",
          attributes: ["id", "name"],
        },
      ],
      order: [["starts_at", "DESC"]],
    });

    return res.status(200).json({
      status: "success",
      message: "Special Shows fetched successfully.",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: "Failed to fetch Special Shows.",
      error: error.message,
    });
  }
};

// Get All Active Special Shows (Public)
exports.getUpcomingSpecialShowsPublic = async (req, res) => {
  try {
    const now = new Date();

    const upcomingShows = await SpecialShows.findAll({
      where: {
        status: "active",
        starts_at: {
          [Op.gt]: now,
        },
        ends_at: {
          [Op.gt]: now,
        },
      },
      include: [
        {
          model: SystemUsers,
          as: "system_users",
          attributes: ["id", "name"],
        },
      ],
      order: [["starts_at", "ASC"]],
    });

    return res.status(200).json({
      status: "success",
      message: "Upcoming Special Shows fetched successfully.",
      count: upcomingShows.length,
      data: upcomingShows,
    });
  } catch (error) {
    console.error("getUpcomingSpecialShowsPublic error:", error);

    return res.status(500).json({
      status: "error",
      message: "Failed to fetch upcoming Special Shows.",
      error: error.message,
    });
  }
};

// Get Currently Running Special Show
exports.getCurrentSpecialShow = async (req, res) => {
  try {
    const now = new Date();

    const specialShow = await SpecialShows.findOne({
      where: {
        status: "active",
        starts_at: {
          [Op.lte]: now,
        },
        ends_at: {
          [Op.gt]: now,
        },
      },
      include: [
        {
          model: SystemUsers,
          as: "system_users",
          attributes: ["id", "name"],
        },
      ],
      order: [["starts_at", "DESC"]],
    });

    return res.status(200).json({
      status: "success",
      message: specialShow
        ? "Currently running Special Show fetched successfully."
        : "No Special Show is currently running.",
      data: specialShow,
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: "Failed to fetch current Special Show.",
      error: error.message,
    });
  }
};

// Get Special Show By ID
exports.getSpecialShowById = async (req, res) => {
  try {
    const { id } = req.params;

    const specialShow = await SpecialShows.findByPk(id, {
      include: [
        {
          model: SystemUsers,
          as: "system_users",
          attributes: ["id", "name"],
        },
      ],
    });

    if (!specialShow) {
      return res.status(404).json({
        status: "error",
        message: "Special Show not found.",
      });
    }

    return res.status(200).json({
      status: "success",
      message: "Special Show fetched successfully.",
      data: specialShow,
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: "Failed to fetch Special Show.",
      error: error.message,
    });
  }
};

// Update Special Show Status
exports.updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid status value.",
      });
    }

    const specialShow = await SpecialShows.findByPk(id);

    if (!specialShow) {
      return res.status(404).json({
        status: "error",
        message: "Special Show not found.",
      });
    }

    const oldData = {
      status: specialShow.status,
    };

    specialShow.status = status;
    await specialShow.save();

    await auditLogs({
      entity_type: "Special Show",
      entity_id: specialShow.id,
      action: "update-status",
      changed_by: req.user.id,
      changes: getDiff(oldData, { status }),
      description: "Special Show status updated",
    });

    return res.status(200).json({
      status: "success",
      message: "Special Show status updated successfully.",
      data: specialShow,
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: "Failed to update Special Show status.",
      error: error.message,
    });
  }
};

// Update Special Show
exports.updateSpecialShow = async (req, res) => {
  const image = req.files?.["image"]?.[0] || null;
  let newImageUrl = null;

  try {
    const { id } = req.params;

    const { title, subtitle, description, rj_id, starts_at, ends_at } =
      req.body;

    const specialShow = await SpecialShows.findByPk(id);

    if (!specialShow) {
      return res.status(404).json({
        status: "error",
        message: "Special Show not found.",
      });
    }

    const oldData = { ...specialShow.dataValues };

    const nextStart = starts_at ?? specialShow.starts_at;
    const nextEnd = ends_at ?? specialShow.ends_at;

    const scheduleError = validateSchedule(nextStart, nextEnd);

    if (scheduleError) {
      return res.status(400).json({
        status: "error",
        message: scheduleError,
      });
    }

    if (rj_id !== undefined) {
      const rj = await SystemUsers.findByPk(rj_id);

      if (!rj) {
        return res.status(404).json({
          status: "error",
          message: "RJ not found.",
        });
      }

      specialShow.rj_id = rj_id;
    }

    // Upload new image
    if (image?.path) {
      newImageUrl = await uploadToCpanel(
        image.path,
        IMAGE_PATH,
        image.originalname,
      );

      specialShow.image = newImageUrl;
    }

    // Remove existing image
    if (req.body.remove_image === "true") {
      if (specialShow.image) {
        const filename = getImageFilename(specialShow.image);

        await deleteFromCpanel(IMAGE_PATH, filename);
      }

      specialShow.image = null;
    }

    specialShow.title = title ?? specialShow.title;
    specialShow.subtitle = subtitle ?? specialShow.subtitle;
    specialShow.description = description ?? specialShow.description;

    specialShow.starts_at = nextStart;
    specialShow.ends_at = nextEnd;

    await specialShow.save();

    // Delete previous image after successful update
    if (newImageUrl && oldData.image) {
      try {
        await deleteFromCpanel(IMAGE_PATH, getImageFilename(oldData.image));
      } catch (deleteError) {
        console.log("Old image deletion failed:", deleteError);
      }
    }

    await auditLogs({
      entity_type: "Special Show",
      entity_id: specialShow.id,
      action: "update",
      changed_by: req.user.id,
      changes: getDiff(oldData, specialShow.dataValues),
      description: "Special Show updated",
    });

    return res.status(200).json({
      status: "success",
      message: "Special Show updated successfully.",
      data: specialShow,
    });
  } catch (error) {
    if (newImageUrl) {
      try {
        await deleteFromCpanel(IMAGE_PATH, getImageFilename(newImageUrl));
      } catch (deleteError) {
        console.log("New image cleanup failed:", deleteError);
      }
    }

    return res.status(500).json({
      status: "error",
      message: "Failed to update Special Show.",
      error: error.message,
    });
  } finally {
    cleanupFile(image);
  }
};

// Delete Special Show (Soft Delete)
exports.deleteSpecialShow = async (req, res) => {
  try {
    const { id } = req.params;

    const specialShow = await SpecialShows.findByPk(id);

    if (!specialShow) {
      return res.status(404).json({
        status: "error",
        message: "Special Show not found.",
      });
    }

    const oldData = { ...specialShow.dataValues };

    await specialShow.destroy();

    await auditLogs({
      entity_type: "Special Show",
      entity_id: oldData.id,
      action: "delete",
      changed_by: req.user.id,
      changes: oldData,
      description: "Special Show deleted",
    });

    return res.status(200).json({
      status: "success",
      message: "Special Show deleted successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: "Failed to delete Special Show.",
      error: error.message,
    });
  }
};
