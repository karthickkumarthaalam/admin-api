const { Op } = require("sequelize");
const db = require("../models");
const pagination = require("../utils/pagination");

const { Members, RadioCustomQuoteRequest, RadioRateCard, RadioRateCardSlot } =
  db;

const parseTime = (value) => {
  if (typeof value !== "string") return null;

  const match = value.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3] || 0);
  if (
    hours > 24 ||
    minutes > 59 ||
    seconds > 59 ||
    (hours === 24 && (minutes !== 0 || seconds !== 0))
  ) {
    return null;
  }

  return hours * 60 + minutes + seconds / 60;
};

const parseDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return Math.floor(date.getTime() / 86400000);
};

const getWeekdayCounts = (firstDay, totalDays) => {
  const counts = Array(7).fill(0);
  const firstWeekday = new Date(firstDay * 86400000).getUTCDay();
  const fullWeeks = Math.floor(totalDays / 7);
  counts.fill(fullWeeks);

  for (let offset = 0; offset < totalDays % 7; offset += 1) {
    counts[(firstWeekday + offset) % 7] += 1;
  }

  return counts;
};

const calculateHourlyCost = (slots, startMinute, endMinute, rateKey) => {
  let total = 0;
  let cursor = startMinute;

  while (cursor < endMinute) {
    const matchingSlots = slots.filter((slot) => {
      const start = parseTime(slot.start_time);
      const parsedEnd = parseTime(slot.end_time);
      const end = parsedEnd === 0 && start > 0 ? 1440 : parsedEnd;
      return start != null && end != null && start <= cursor && cursor < end;
    });

    if (matchingSlots.length !== 1) {
      return {
        error:
          matchingSlots.length === 0
            ? "The selected time window includes hours without a configured rate."
            : "The rate card has overlapping time bands for the selected window.",
      };
    }

    const slot = matchingSlots[0];
    const slotStart = parseTime(slot.start_time);
    const parsedEnd = parseTime(slot.end_time);
    const slotEnd = parsedEnd === 0 && slotStart > 0 ? 1440 : parsedEnd;
    const rawRate = slot[rateKey];
    const hourlyRate = Number(rawRate);

    if (
      rawRate == null ||
      rawRate === "" ||
      !Number.isFinite(hourlyRate) ||
      hourlyRate < 0
    ) {
      return {
        error: "A valid rate is not configured for the selected hours.",
      };
    }

    const nextMinute = Math.min(endMinute, slotEnd);
    if (nextMinute <= cursor) {
      return { error: "The rate card contains an invalid time band." };
    }

    total += ((nextMinute - cursor) / 60) * hourlyRate;
    cursor = nextMinute;
  }

  return { total };
};

const calculateEstimate = ({
  slots,
  startDate,
  endDate,
  startMinute,
  endMinute,
  spotsPerDay,
}) => {
  const firstDay = parseDate(startDate);
  const lastDay = parseDate(endDate);

  if (firstDay == null || lastDay == null || lastDay < firstDay) {
    return { error: "Choose a valid date range." };
  }
  if (
    !Number.isFinite(startMinute) ||
    !Number.isFinite(endMinute) ||
    startMinute < 0 ||
    startMinute >= 1440 ||
    endMinute < 0 ||
    endMinute > 1440 ||
    startMinute === endMinute
  ) {
    return { error: "Choose different, valid feature start and end times." };
  }
  if (
    !Number.isSafeInteger(spotsPerDay) ||
    spotsPerDay < 1 ||
    spotsPerDay > 10000
  ) {
    return { error: "Spots per day must be a positive whole number." };
  }
  if (!Array.isArray(slots) || slots.length === 0) {
    return { error: "No hourly rates are available for this calculation." };
  }

  const weekdayCounts = getWeekdayCounts(firstDay, lastDay - firstDay + 1);
  let total = 0;

  for (let weekday = 0; weekday < 7; weekday += 1) {
    if (!weekdayCounts[weekday]) continue;

    const segments =
      endMinute > startMinute
        ? [{ weekday, start: startMinute, end: endMinute }]
        : [
            { weekday, start: startMinute, end: 1440 },
            { weekday: (weekday + 1) % 7, start: 0, end: endMinute },
          ];

    for (const segment of segments) {
      if (segment.start === segment.end) continue;

      const rateKey =
        segment.weekday === 6
          ? "saturday_price"
          : segment.weekday === 0
            ? "sunday_price"
            : "weekday_price";
      const segmentCost = calculateHourlyCost(
        slots,
        segment.start,
        segment.end,
        rateKey,
      );
      if (segmentCost.error) return segmentCost;
      total += segmentCost.total * spotsPerDay * weekdayCounts[weekday];
    }
  }

  return { total: Number(total.toFixed(2)) };
};

exports.createRadioCustomQuoteRequest = async (req, res) => {
  const memberId = Number(req.user?.id);
  if (!Number.isSafeInteger(memberId) || memberId <= 0) {
    return res.status(401).json({ message: "Sign in to request a callback." });
  }

  const {
    feature_title: featureTitle,
    start_time: startTimeValue,
    end_time: endTimeValue,
    spots_per_day: spotsValue,
    start_date: startDate,
    end_date: endDate,
  } = req.body || {};
  const startMinute = parseTime(startTimeValue);
  const endMinute = parseTime(endTimeValue);
  const spotsPerDay = Number(spotsValue);

  if (
    typeof featureTitle !== "string" ||
    !featureTitle.trim() ||
    featureTitle.trim().length > 255
  ) {
    return res
      .status(400)
      .json({ message: "A valid feature title is required." });
  }
  if (startMinute == null || endMinute == null) {
    return res
      .status(400)
      .json({ message: "Valid feature times are required." });
  }
  if (
    !Number.isSafeInteger(spotsPerDay) ||
    spotsPerDay < 1 ||
    spotsPerDay > 10000
  ) {
    return res
      .status(400)
      .json({ message: "Spots per day must be a positive whole number." });
  }
  if (parseDate(startDate) == null || parseDate(endDate) == null) {
    return res
      .status(400)
      .json({ message: "Valid start and end dates are required." });
  }

  try {
    const member = await Members.findByPk(memberId, {
      attributes: ["id", "member_id", "name", "email", "phone"],
    });
    if (
      !member ||
      member.email.toLowerCase() !== String(req.user.email || "").toLowerCase()
    ) {
      return res
        .status(404)
        .json({ message: "Registered member was not found." });
    }

    const rateCard = await RadioRateCard.findOne({
      include: [
        {
          model: RadioRateCardSlot,
          as: "slots",
          required: false,
        },
      ],
      order: [[{ model: RadioRateCardSlot, as: "slots" }, "start_time", "ASC"]],
    });
    if (!rateCard) {
      return res.status(503).json({
        message: "Radio rates are not available to calculate this estimate.",
      });
    }

    const estimate = calculateEstimate({
      slots: rateCard.slots,
      startDate,
      endDate,
      startMinute,
      endMinute,
      spotsPerDay,
    });
    if (estimate.error) {
      return res.status(422).json({ message: estimate.error });
    }
    if (!Number.isFinite(estimate.total) || estimate.total > 9999999999.99) {
      return res.status(422).json({
        message: "The requested estimate exceeds the supported range.",
      });
    }

    const request = await RadioCustomQuoteRequest.create({
      member_id: member.id,
      member_number: member.member_id,
      member_name: member.name,
      member_email: member.email,
      member_phone: member.phone,
      feature_title: featureTitle.trim(),
      start_time: startTimeValue,
      end_time: endTimeValue,
      spots_per_day: spotsPerDay,
      start_date: startDate,
      end_date: endDate,
      estimated_total: estimate.total,
      currency: rateCard.currency,
    });

    return res.status(201).json({
      message: "Your callback request has been sent to our team.",
      data: request,
    });
  } catch (error) {
    console.error("Create Radio Custom Quote Request Error:", error);
    return res.status(500).json({
      message: "Failed to save the callback request.",
    });
  }
};

exports.getRadioCustomQuoteRequests = async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const where = {};

  if (req.query.status) {
    if (!["pending", "contacted"].includes(req.query.status)) {
      return res.status(400).json({ message: "Invalid request status." });
    }
    where.status = req.query.status;
  }

  if (req.query.search) {
    const search = `%${String(req.query.search).trim()}%`;
    where[Op.or] = [
      { member_name: { [Op.like]: search } },
      { member_email: { [Op.like]: search } },
      { member_phone: { [Op.like]: search } },
      { member_number: { [Op.like]: search } },
      { feature_title: { [Op.like]: search } },
    ];
  }

  try {
    const result = await pagination(RadioCustomQuoteRequest, {
      page,
      limit,
      where,
      order: [["created_at", "DESC"]],
    });

    return res.status(200).json({
      message: "Radio custom quote requests fetched successfully.",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Get Radio Custom Quote Requests Error:", error);
    return res.status(500).json({
      message: "Failed to load radio custom quote requests.",
    });
  }
};

exports.markRadioCustomQuoteRequestContacted = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "A valid request ID is required." });
  }

  try {
    const request = await RadioCustomQuoteRequest.findByPk(id);
    if (!request) {
      return res.status(404).json({ message: "Quote request not found." });
    }

    await request.update({ status: "contacted" });
    return res.status(200).json({
      message: "Quote request marked as contacted.",
      data: request,
    });
  } catch (error) {
    console.error("Update Radio Custom Quote Request Error:", error);
    return res.status(500).json({
      message: "Failed to update the quote request.",
    });
  }
};
