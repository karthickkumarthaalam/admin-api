const {
  RadioProgram,
  ProgramCategory,
  SystemUsers,
  RadioStation,
  FlashNews,
  FlashNewsItem,
} = require("../models");
const { Op, Sequelize } = require("sequelize");
const pagination = require("../utils/pagination");
const moment = require("moment-timezone");
const getDiff = require("../utils/getDiff");
const auditLogs = require("../controllers/auditLogsController");

exports.createRadioProgram = async (req, res) => {
  try {
    const {
      program_category_id,
      rj_id,
      country,
      radio_station_id,
      broadcast_days,
      status,
    } = req.body;

    if (
      !program_category_id ||
      !rj_id ||
      !radio_station_id ||
      !broadcast_days
    ) {
      return res.status(400).json({ message: "Missing required fields." });
    }

    const newProgram = await RadioProgram.create({
      program_category_id,
      rj_id,
      country,
      radio_station_id,
      broadcast_days,
      status: status || "active",
    });

    await auditLogs({
      entity_type: "Radio Program",
      entity_id: newProgram.id,
      action: "create",
      changed_by: req.user.id,
      changes: newProgram.dataValues,
      description: "Radio Program created",
    });

    res.status(201).json({
      message: "Radio program created successfully.",
      data: newProgram,
    });
  } catch (error) {
    console.error("Create Radio Program Error:", error);
    res.status(500).json({
      message: "Failed to create radio program.",
      error: error.message,
    });
  }
};

exports.getAllRadioPrograms = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const search = req.query.search || "";

    const whereCondition = {};

    if (search) {
      whereCondition[Op.or] = [{ country: { [Op.like]: `%${search}%` } }];
    }

    if (req.query.status) {
      whereCondition.status = req.query.status;
    }

    if (req.query.user_id) {
      const systemUser = await SystemUsers.findOne({
        where: {
          user_id: req.query.user_id,
        },
      });

      whereCondition.rj_id = systemUser.id;
    }

    const result = await pagination(RadioProgram, {
      page,
      limit,
      where: whereCondition,
      order: [
        [
          { model: ProgramCategory, as: "program_category" },
          "start_time",
          "ASC",
        ],
      ],
      include: [
        { model: ProgramCategory, as: "program_category" },
        { model: SystemUsers, as: "system_users" },
        { model: RadioStation, as: "radio_station" },
      ],
    });

    res.status(200).json({
      message: "Radio programs fetched successfully.",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Get All Radio Programs Error:", error);
    res.status(500).json({
      message: "Failed to fetch radio programs.",
      error: error.message,
    });
  }
};

exports.getRadioProgramById = async (req, res) => {
  try {
    const program = await RadioProgram.findByPk(req.params.id, {
      include: [
        { model: ProgramCategory, as: "program_category" },
        { model: SystemUsers, as: "system_users" },
        { model: RadioStation, as: "radio_station" },
      ],
    });

    if (!program) {
      return res.status(404).json({ message: "Radio program not found." });
    }

    res.status(200).json({ data: program });
  } catch (error) {
    console.error("Get Radio Program By ID Error:", error);
    res.status(500).json({
      message: "Failed to fetch radio program.",
      error: error.message,
    });
  }
};

exports.updateRadioProgram = async (req, res) => {
  try {
    const program = await RadioProgram.findByPk(req.params.id);

    if (!program) {
      return res.status(404).json({ message: "Radio program not found." });
    }

    const oldData = { ...program.dataValues };

    const {
      program_category_id,
      rj_id,
      country,
      radio_station_id,
      broadcast_days,
      show_host_name,
      show_program_name,
      show_timing,
      show_host_profile,
      status,
    } = req.body;

    await program.update({
      program_category_id: program_category_id ?? program.program_category_id,
      rj_id: rj_id ?? program.rj_id,
      country: country ?? program.country,
      radio_station_id: radio_station_id ?? program.radio_station_id,
      broadcast_days: broadcast_days ?? program.broadcast_days,
      status: status ?? program.status,
      show_host_name:
        typeof show_host_name !== "undefined"
          ? show_host_name
          : program.show_host_name,
      show_program_name:
        typeof show_program_name !== "undefined"
          ? show_program_name
          : program.show_program_name,
      show_timing:
        typeof show_timing !== "undefined" ? show_timing : program.show_timing,
      show_host_profile:
        typeof show_host_profile !== "undefined"
          ? show_host_profile
          : program.show_host_profile,
    });

    await auditLogs({
      entity_type: "Radio Program",
      entity_id: program.id,
      action: "update",
      changed_by: req.user.id,
      changes: getDiff(oldData, program.dataValues),
      description: "Radio Program updated",
    });

    res.status(200).json({
      message: "Radio program updated successfully.",
      data: program,
    });
  } catch (error) {
    console.error("Update Radio Program Error:", error);
    res.status(500).json({
      message: "Failed to update radio program.",
      error: error.message,
    });
  }
};

exports.updateProgramStatus = async (req, res) => {
  try {
    const program = await RadioProgram.findByPk(req.params.id);
    if (!program) {
      return res.status(404).json({ message: "Radio program not found." });
    }

    const oldData = { status: program.status };

    const newStatus = program.status === "active" ? "in-active" : "active";
    await program.update({ status: newStatus });

    await auditLogs({
      entity_type: "Radio Program",
      entity_id: program.id,
      action: "update-status",
      changed_by: req.user.id,
      changes: getDiff(oldData, { status: newStatus }),
      description: "Radio Program status updated",
    });

    res.status(200).json({
      message: `Radio program status updated to ${newStatus}.`,
      data: program,
    });
  } catch (error) {
    console.error("Update Program Status Error:", error);
    res
      .status(500)
      .json({ message: "Failed to update status.", error: error.message });
  }
};

exports.deleteRadioProgram = async (req, res) => {
  try {
    const program = await RadioProgram.findByPk(req.params.id);

    if (!program) {
      return res.status(404).json({ message: "Radio program not found." });
    }

    const oldData = { ...program.dataValues };

    await program.destroy();

    // AUDIT - DELETE
    await auditLogs({
      entity_type: "radio_program",
      entity_id: oldData.id,
      action: "delete",
      changed_by: req.user.id,
      changes: oldData,
      description: "Radio Program deleted",
    });

    res.status(200).json({ message: "Radio program deleted successfully." });
  } catch (error) {
    console.error("Delete Radio Program Error:", error);
    res.status(500).json({
      message: "Failed to delete radio program.",
      error: error.message,
    });
  }
};

exports.getTodayPrograms = async (req, res) => {
  try {
    const timeZone = "Europe/Zurich";
    const nowCH = moment().tz(timeZone);
    const today = nowCH.format("dddd");

    const programs = await RadioProgram.findAll({
      where: {
        status: "active",
        [Op.and]: Sequelize.where(
          Sequelize.fn("FIND_IN_SET", today, Sequelize.col("broadcast_days")),
          { [Op.gt]: 0 },
        ),
      },
      include: [
        {
          model: ProgramCategory,
          as: "program_category",
        },
        {
          model: SystemUsers,
          as: "system_users",
        },
      ],
      order: [[Sequelize.col("program_category.start_time"), "ASC"]],
    });

    return res.status(200).json({
      message: "Today's programs fetched successfully",
      day: today,
      date: nowCH.format("YYYY-MM-DD"),
      count: programs.length,
      programs,
    });
  } catch (error) {
    console.error("getTodayPrograms error:", error);

    return res.status(500).json({
      message: "Failed to fetch today's programs",
      error: error.message,
    });
  }
};

exports.getCurrentProgram = async (req, res) => {
  try {
    const timezone = "Europe/Zurich";
    const nowCH = moment().tz(timezone);
    const currentTime = nowCH.format("HH:mm:ss");
    const today = nowCH.format("dddd");

    const getBroadcastDays = (days) =>
      (days || "").split(",").map((day) => day.trim());

    const programs = await RadioProgram.findAll({
      where: { status: "active" },
      include: [
        { model: ProgramCategory, as: "program_category" },
        { model: SystemUsers, as: "system_users" },
        { model: RadioStation, as: "radio_station" },
      ],
    });

    const currentProgram = programs.find((program) => {
      const category = program.program_category;

      if (!category) return false;

      const broadcastDays = getBroadcastDays(program.broadcast_days);
      const startTime = category.start_time;
      const endTime = category.end_time;

      const isTodayScheduled = broadcastDays.includes(today);

      if (startTime <= endTime) {
        return (
          isTodayScheduled && currentTime >= startTime && currentTime < endTime
        );
      }

      if (currentTime >= startTime) {
        return isTodayScheduled;
      }

      if (currentTime < endTime) {
        const yesterday = nowCH.clone().subtract(1, "day").format("dddd");

        return broadcastDays.includes(yesterday);
      }

      return false;
    });

    if (!currentProgram) {
      return res.status(404).json({
        message: "No program currently running",
      });
    }

    const flashNews = await FlashNews.findAll({
      include: [
        {
          model: ProgramCategory,
          as: "categories",
          where: {
            id: currentProgram.program_category.id,
          },
          attributes: [],
          through: { attributes: [] },
        },
        {
          model: FlashNewsItem,
          as: "items",
          attributes: ["id", "content", "status"],
          where: { status: "active" },
          required: true,
        },
      ],
      where: {
        status: "active",
        [Op.and]: [
          {
            [Op.or]: [
              { start_date: null },
              { start_date: { [Op.lte]: nowCH.format("YYYY-MM-DD") } },
            ],
          },
          {
            [Op.or]: [
              { end_date: null },
              { end_date: { [Op.gte]: nowCH.format("YYYY-MM-DD") } },
            ],
          },
        ],
      },
      order: [["createdAt", "DESC"]],
    });

    return res.json({
      current: currentProgram,
      flash_news: flashNews,
    });
  } catch (error) {
    console.error("getCurrentProgram error:", error);

    return res.status(500).json({
      message: "Error fetching current program",
    });
  }
};
