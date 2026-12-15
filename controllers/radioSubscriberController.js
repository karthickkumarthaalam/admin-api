const { Op } = require("sequelize");
const db = require("../models");
const pagination = require("../utils/pagination");

const {
  Members,
  RadioSubscriber,
  RadioPackageSubscription,
  RadioPackageSubscriptionPayment,
  RadioPackageDuration,
  RadioPackage,
} = db;

const subscriberSubscriptionsInclude = () => ({
  model: RadioPackageSubscription,
  as: "subscriptions",
  separate: true,
  order: [["created_at", "DESC"]],
  include: [
    {
      model: Members,
      as: "member",
      attributes: ["id", "member_id", "name", "email", "phone"],
      required: false,
    },
    {
      model: RadioPackageDuration,
      as: "duration",
      include: [
        {
          model: RadioPackage,
          as: "radio_package",
          attributes: ["id", "title", "currency"],
        },
      ],
    },
    {
      model: RadioPackageSubscriptionPayment,
      as: "payments",
      separate: true,
      order: [["paid_at", "DESC"]],
    },
  ],
});

const subscriberFields = [
  "name",
  "email",
  "phone",
  "company_name",
  "address1",
  "address2",
  "city",
  "state",
  "postal_code",
  "country",
];

const validateSubscriber = (body, isUpdate = false) => {
  for (const field of subscriberFields) {
    const value = body[field];
    if (value !== undefined && value !== null && typeof value !== "string") {
      return `${field} must be a string`;
    }
  }

  if (!isUpdate) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      return "Name is required";
    }
    if (
      typeof body.email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
    ) {
      return "A valid email is required";
    }
    if (typeof body.phone !== "string" || !body.phone.trim()) {
      return "Phone is required";
    }
  }

  if (
    isUpdate &&
    ["name", "email", "phone"].some(
      (field) =>
        body[field] !== undefined &&
        (typeof body[field] !== "string" || !body[field].trim()),
    )
  ) {
    return "Name, email, and phone cannot be empty";
  }

  if (
    body.email !== undefined &&
    body.email !== null &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
  ) {
    return "A valid email is required";
  }

  return null;
};

const normalizeSubscriberFields = (body) =>
  Object.fromEntries(
    subscriberFields
      .filter((field) => body[field] !== undefined)
      .map((field) => [
        field,
        typeof body[field] === "string" ? body[field].trim() : body[field],
      ]),
  );

exports.createRadioSubscriber = async (req, res) => {
  const validationError = validateSubscriber(req.body);
  if (validationError) {
    return res.status(400).json({ message: validationError });
  }

  try {
    const email = req.body.email.trim().toLowerCase();
    const phone = req.body.phone.trim();
    const existingSubscriber = await RadioSubscriber.findOne({
      where: {
        [Op.or]: [{ email }, { phone }],
      },
    });

    if (existingSubscriber) {
      return res.status(409).json({
        message: "A radio subscriber with this email or phone already exists",
        data: { radio_subscriber_id: existingSubscriber.id },
      });
    }

    const subscriber = await RadioSubscriber.create({
      ...normalizeSubscriberFields(req.body),
      email,
      phone,
    });

    return res.status(201).json({
      message: "Radio subscriber created successfully",
      data: subscriber,
    });
  } catch (error) {
    console.error("Create Radio Subscriber Error:", error);
    return res.status(500).json({
      message: "Failed to create radio subscriber",
      error: error.message,
    });
  }
};

exports.getAllRadioSubscribers = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
    const where = {};

    if (req.query.search) {
      const search = `%${req.query.search}%`;
      where[Op.or] = [
        { name: { [Op.like]: search } },
        { email: { [Op.like]: search } },
        { phone: { [Op.like]: search } },
        { company_name: { [Op.like]: search } },
      ];
    }

    const result = await pagination(RadioSubscriber, {
      page,
      limit,
      where,
      order: [["created_at", "DESC"]],
      include: [subscriberSubscriptionsInclude()],
    });

    return res.status(200).json({
      message: "Radio subscribers fetched successfully",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Get Radio Subscribers Error:", error);
    return res.status(500).json({
      message: "Failed to fetch radio subscribers",
      error: error.message,
    });
  }
};

exports.getRadioSubscriberById = async (req, res) => {
  try {
    const subscriber = await RadioSubscriber.findByPk(req.params.id, {
      include: [subscriberSubscriptionsInclude()],
    });

    if (!subscriber) {
      return res.status(404).json({ message: "Radio subscriber not found" });
    }

    return res.status(200).json({
      message: "Radio subscriber fetched successfully",
      data: subscriber,
    });
  } catch (error) {
    console.error("Get Radio Subscriber Error:", error);
    return res.status(500).json({
      message: "Failed to fetch radio subscriber",
      error: error.message,
    });
  }
};

exports.getRadioSubscriberByMemberId = async (req, res) => {
  const memberId = req.params.member_id?.trim();
  if (!memberId || memberId.length > 6) {
    return res.status(400).json({ message: "A valid member ID is required" });
  }

  try {
    const member = await Members.findOne({
      where: { member_id: memberId },
      attributes: ["id", "member_id", "name", "email", "phone"],
    });
    if (!member) {
      return res.status(404).json({ message: "Member not found" });
    }

    const subscriptions = await RadioPackageSubscription.findAll({
      where: { member_id: memberId },
      include: [
        {
          model: Members,
          as: "member",
          attributes: ["id", "member_id", "name", "email", "phone"],
        },
        {
          model: RadioSubscriber,
          as: "subscriber",
        },
        {
          model: RadioPackageDuration,
          as: "duration",
          include: [
            {
              model: RadioPackage,
              as: "radio_package",
              attributes: ["id", "title", "currency"],
            },
          ],
        },
        {
          model: RadioPackageSubscriptionPayment,
          as: "payments",
          separate: true,
          order: [["paid_at", "DESC"]],
        },
      ],
      order: [["created_at", "DESC"]],
    });

    return res.status(200).json({
      message: "Member radio subscriptions fetched successfully",
      data: subscriptions,
    });
  } catch (error) {
    console.error("Get Member Radio Subscriptions Error:", error);
    return res.status(500).json({
      message: "Failed to fetch member radio subscriptions",
      error: error.message,
    });
  }
};

exports.updateRadioSubscriber = async (req, res) => {
  const validationError = validateSubscriber(req.body, true);
  if (validationError) {
    return res.status(400).json({ message: validationError });
  }

  try {
    const subscriber = await RadioSubscriber.findByPk(req.params.id);
    if (!subscriber) {
      return res.status(404).json({ message: "Radio subscriber not found" });
    }

    const updates = normalizeSubscriberFields(req.body);
    const duplicateConditions = [];

    if (updates.email) {
      updates.email = updates.email.toLowerCase();
      duplicateConditions.push({ email: updates.email });
    }
    if (updates.phone) {
      duplicateConditions.push({ phone: updates.phone });
    }

    if (duplicateConditions.length > 0) {
      const duplicateSubscriber = await RadioSubscriber.findOne({
        where: {
          id: { [Op.ne]: subscriber.id },
          [Op.or]: duplicateConditions,
        },
      });

      if (duplicateSubscriber) {
        return res.status(409).json({
          message: "Another radio subscriber with this email or phone exists",
        });
      }
    }

    await subscriber.update(updates);

    return res.status(200).json({
      message: "Radio subscriber updated successfully",
      data: subscriber,
    });
  } catch (error) {
    console.error("Update Radio Subscriber Error:", error);
    return res.status(500).json({
      message: "Failed to update radio subscriber",
      error: error.message,
    });
  }
};

exports.deleteRadioSubscriber = async (req, res) => {
  try {
    const subscriber = await RadioSubscriber.findByPk(req.params.id);
    if (!subscriber) {
      return res.status(404).json({ message: "Radio subscriber not found" });
    }

    const activeSubscription = await RadioPackageSubscription.findOne({
      where: {
        radio_subscriber_id: subscriber.id,
        status: "active",
      },
    });

    if (activeSubscription) {
      return res.status(400).json({
        message: "Cannot delete a subscriber with an active subscription",
      });
    }

    await subscriber.destroy();

    return res.status(200).json({
      message: "Radio subscriber deleted successfully",
    });
  } catch (error) {
    console.error("Delete Radio Subscriber Error:", error);
    return res.status(500).json({
      message: "Failed to delete radio subscriber",
      error: error.message,
    });
  }
};
