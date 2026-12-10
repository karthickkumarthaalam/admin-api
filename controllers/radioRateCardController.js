const db = require("../models");

const { RadioRateCard, RadioRateCardSlot, sequelize } = db;

// Generate expected 24 hourly slots
const getExpectedSlots = () => {
  return Array.from({ length: 24 }, (_, hour) => {
    const nextHour = (hour + 1) % 24;

    return {
      start_time: `${String(hour).padStart(2, "0")}:00:00`,
      end_time: `${String(nextHour).padStart(2, "0")}:00:00`,
    };
  });
};

// Validate rate card payload
const validateSlots = (slots) => {
  if (!Array.isArray(slots) || slots.length !== 24) {
    return "Exactly 24 hourly slots are required.";
  }

  const expectedSlots = getExpectedSlots();

  const normalizedSlots = slots.map((slot) => ({
    ...slot,
    start_time: slot.start_time?.substring(0, 5) + ":00",
    end_time: slot.end_time?.substring(0, 5) + ":00",
  }));

  for (const expected of expectedSlots) {
    const slot = normalizedSlots.find(
      (item) => item.start_time === expected.start_time,
    );

    if (!slot) {
      return `Missing time slot: ${expected.start_time}`;
    }

    if (slot.end_time !== expected.end_time) {
      return `Invalid end time for slot ${expected.start_time}`;
    }

    const prices = [slot.weekday_price, slot.saturday_price, slot.sunday_price];

    for (const price of prices) {
      if (
        price === null ||
        price === undefined ||
        price === "" ||
        !/^\d+(\.\d{1,2})?$/.test(String(price)) ||
        !Number.isFinite(Number(price))
      ) {
        return `Invalid price for slot ${expected.start_time}. Prices must be non-negative with up to 2 decimal places.`;
      }
    }
  }

  return null;
};

// Fetch complete rate card
const getRateCardData = async (transaction = null) => {
  return await RadioRateCard.findOne({
    include: [
      {
        model: RadioRateCardSlot,
        as: "slots",
        required: false,
      },
    ],
    order: [[{ model: RadioRateCardSlot, as: "slots" }, "start_time", "ASC"]],
    transaction,
  });
};

// Save all 24 slots
const saveRateCardSlots = async (rateCardId, slots, transaction) => {
  for (const slot of slots) {
    const [rateCardSlot, created] = await RadioRateCardSlot.findOrCreate({
      where: {
        radio_rate_card_id: rateCardId,
        start_time: slot.start_time,
      },
      defaults: {
        radio_rate_card_id: rateCardId,
        start_time: slot.start_time,
        end_time: slot.end_time,
        weekday_price: slot.weekday_price,
        saturday_price: slot.saturday_price,
        sunday_price: slot.sunday_price,
      },
      transaction,
    });

    if (!created) {
      await rateCardSlot.update(
        {
          end_time: slot.end_time,
          weekday_price: slot.weekday_price,
          saturday_price: slot.saturday_price,
          sunday_price: slot.sunday_price,
        },
        { transaction },
      );
    }
  }
};

// GET: Fetch Radio Rate Card
exports.getRateCard = async (req, res) => {
  try {
    const rateCard = await getRateCardData();

    if (!rateCard) {
      return res.status(404).json({
        success: false,
        message: "Radio rate card not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Radio rate card fetched successfully.",
      data: rateCard,
    });
  } catch (error) {
    console.error("Get Radio Rate Card Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch radio rate card.",
      error: error.message,
    });
  }
};

// POST: Create initial Radio Rate Card
exports.createRateCard = async (req, res) => {
  const { currency = "CHF", slots } = req.body;

  try {
    const validationError = validateSlots(slots);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      return res.status(400).json({
        success: false,
        message: "Invalid currency code.",
      });
    }

    const rateCard = await sequelize.transaction(async (transaction) => {
      const existingRateCard = await RadioRateCard.findOne({
        transaction,
      });

      if (existingRateCard) {
        const error = new Error("Radio rate card already exists.");
        error.statusCode = 409;
        throw error;
      }

      const newRateCard = await RadioRateCard.create(
        { currency },
        { transaction },
      );

      await saveRateCardSlots(newRateCard.id, slots, transaction);

      return await getRateCardData(transaction);
    });

    return res.status(201).json({
      success: true,
      message: "Radio rate card created successfully.",
      data: rateCard,
    });
  } catch (error) {
    console.error("Create Radio Rate Card Error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to create radio rate card.",
    });
  }
};

// PUT: Update existing Radio Rate Card
exports.updateRateCard = async (req, res) => {
  const { currency, slots } = req.body;

  try {
    const validationError = validateSlots(slots);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    if (currency !== undefined && !/^[A-Z]{3}$/.test(currency)) {
      return res.status(400).json({
        success: false,
        message: "Invalid currency code.",
      });
    }

    const rateCard = await sequelize.transaction(async (transaction) => {
      const existingRateCard = await RadioRateCard.findOne({
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!existingRateCard) {
        const error = new Error("Radio rate card not found.");
        error.statusCode = 404;
        throw error;
      }

      if (currency !== undefined) {
        await existingRateCard.update({ currency }, { transaction });
      }

      await saveRateCardSlots(existingRateCard.id, slots, transaction);

      return await getRateCardData(transaction);
    });

    return res.status(200).json({
      success: true,
      message: "Radio rate card updated successfully.",
      data: rateCard,
    });
  } catch (error) {
    console.error("Update Radio Rate Card Error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to update radio rate card.",
    });
  }
};
