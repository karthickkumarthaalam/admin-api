const { Op } = require("sequelize");
const db = require("../models");

const { AuditLogs, Event, Members, RadioProgram, RadioStation, SystemUsers } =
  db;

const percentChange = (current, previous) => {
  if (previous === 0) return current === 0 ? 0 : 100;
  return Math.round(((current - previous) / previous) * 100);
};

const formatTrend = (current, previous) => {
  const change = percentChange(current, previous);
  return {
    percentage: change,
    label: `${change >= 0 ? "+" : ""}${change}%`,
    direction: change > 0 ? "up" : change < 0 ? "down" : "flat",
  };
};

const getMonthWindows = () => {
  const now = new Date();
  const currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return { currentStart, previousStart, now };
};

const countCreatedInWindows = async (model, where = {}) => {
  const { currentStart, previousStart, now } = getMonthWindows();
  const [current, previous] = await Promise.all([
    model.count({
      where: { ...where, createdAt: { [Op.gte]: currentStart, [Op.lt]: now } },
    }),
    model.count({
      where: {
        ...where,
        createdAt: { [Op.gte]: previousStart, [Op.lt]: currentStart },
      },
    }),
  ]);
  return formatTrend(current, previous);
};

const relativeTime = (date) => {
  const elapsed = Math.max(0, Date.now() - new Date(date).getTime());
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(date).toLocaleDateString();
};

const activityTitle = (log) => {
  if (log.description) return log.description;
  const entity = (log.entity_type || "platform").replace(/\s+/g, " ").trim();
  return `${entity} ${log.action || "updated"}`;
};

exports.getDashboard = async (req, res) => {
  try {
    const [
      users,
      activeRjs,
      programs,
      events,
      upcomingEvents,
      activeStations,
      activities,
    ] = await Promise.all([
      Members.count(),
      SystemUsers.count({ where: { status: "active" } }),
      RadioProgram.count(),
      Event.count(),
      Event.count({
        where: {
          status: { [Op.notIn]: ["cancelled", "completed"] },
          [Op.or]: [
            { start_date: { [Op.gte]: new Date().toISOString().slice(0, 10) } },
            { status: "ongoing" },
          ],
        },
      }),
      RadioStation.findAll({
        where: { status: "active" },
        attributes: ["id", "station_name", "radio_stream_url", "status"],
        order: [["createdAt", "DESC"]],
      }),
      AuditLogs.findAll({
        limit: Math.min(
          Math.max(Number.parseInt(req.query.activityLimit, 10) || 5, 1),
          20,
        ),
        order: [["createdAt", "DESC"]],
        include: [
          { model: SystemUsers, as: "user", attributes: ["id", "name"] },
        ],
      }),
    ]);

    const [userTrend, rjTrend, programTrend, eventTrend] = await Promise.all([
      countCreatedInWindows(Members),
      countCreatedInWindows(SystemUsers, { status: "active" }),
      countCreatedInWindows(RadioProgram),
      countCreatedInWindows(Event),
    ]);

    const stats = [
      {
        key: "users",
        title: "Total Users",
        value: users,
        description: "Registered users",
        trend: userTrend,
      },
      {
        key: "rjs",
        title: "Total RJs",
        value: activeRjs,
        description: "Active radio jockeys",
        trend: rjTrend,
      },
      {
        key: "programs",
        title: "Total Programs",
        value: programs,
        description: "Radio programs",
        trend: programTrend,
      },
      {
        key: "events",
        title: "Total Events",
        value: events,
        description: "Upcoming & past events",
        trend: eventTrend,
      },
    ];

    const recentActivity = activities.map((log) => ({
      id: log.id,
      entityType: log.entity_type,
      action: log.action,
      title: activityTitle(log),
      description: log.user?.name
        ? `${log.user.name} · ${log.entity_type} ${log.action}`
        : `${log.entity_type} ${log.action}`,
      actor: log.user?.name || null,
      createdAt: log.createdAt,
      timeAgo: relativeTime(log.createdAt),
    }));

    const services = [
      {
        key: "api",
        title: "API Services",
        status: "operational",
        details: "Dashboard request completed",
      },
      {
        key: "database",
        title: "Database",
        status: "operational",
        details: "Dashboard data loaded",
      },
      {
        key: "media",
        title: "Media Services",
        status: "unknown",
        details: "Health monitoring is not configured",
      },
      {
        key: "radio",
        title: "Radio Streaming",
        status: activeStations.length ? "configured" : "unknown",
        details: activeStations.length
          ? "Active station configured; stream playback is not monitored"
          : "No active station configured",
      },
    ];

    return res.status(200).json({
      status: "success",
      data: {
        generatedAt: new Date().toISOString(),
        stats,
        quickOverview: [
          {
            key: "users",
            label: "Users",
            description: "Registered accounts",
            value: users,
          },
          {
            key: "rjs",
            label: "RJs",
            description: "Active presenters",
            value: activeRjs,
          },
          {
            key: "programs",
            label: "Programs",
            description: "Available programs",
            value: programs,
          },
          {
            key: "events",
            label: "Events",
            description: "Upcoming events",
            value: upcomingEvents,
          },
        ],
        liveRadio: {
          status: activeStations.length ? "configured" : "offline",
          isLive: true,
          title: activeStations[0]?.station_name || "Thaalam Live Radio",
          description: activeStations.length
            ? "An active radio station is configured; live playback is not monitored"
            : "No active radio station is configured",
          station: activeStations[0] || null,
        },
        recentActivity,
        services,
      },
    });
  } catch (error) {
    console.error("Failed to fetch dashboard data:", error);
    return res
      .status(500)
      .json({ status: "error", message: "Failed to fetch dashboard data" });
  }
};
