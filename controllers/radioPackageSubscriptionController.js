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

const toMinorUnits = (value) => {
  if (value === null || value === undefined || String(value).trim() === "") {
    return null;
  }

  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;

  const minorUnits = Math.round(amount * 100);
  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
};

const getSubscriptionTotal = (subscription) =>
  toMinorUnits(subscription.negotiated_amount ?? subscription.amount);

const getPaymentStatus = (amountPaid, totalAmount) => {
  if (amountPaid >= totalAmount) return "paid";
  if (amountPaid === 0) return "unpaid";
  return "partial";
};

const isValidDate = (value) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && !Number.isNaN(new Date(value).getTime()));

const isValidFeatureList = (features) =>
  Array.isArray(features) &&
  features.every(
    (feature) =>
      feature &&
      typeof feature.title === "string" &&
      feature.title.trim().length > 0 &&
      typeof feature.start_time === "string" &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(feature.start_time) &&
      typeof feature.end_time === "string" &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(feature.end_time) &&
      Number.isSafeInteger(feature.spots_per_day) &&
      feature.spots_per_day >= 0,
  );

const subscriptionIncludes = () => [
  {
    model: Members,
    as: "member",
    attributes: ["id", "member_id", "name", "email", "phone"],
    required: false,
  },
  {
    model: RadioSubscriber,
    as: "subscriber",
    paranoid: false,
  },
  {
    model: RadioPackageDuration,
    as: "duration",
    include: [
      {
        model: RadioPackage,
        as: "radio_package",
        attributes: ["id", "title", "currency"],
        paranoid: false,
      },
    ],
  },
  {
    model: RadioPackageSubscriptionPayment,
    as: "payments",
    separate: true,
    order: [["paid_at", "DESC"]],
  },
];

const validatePaymentDetails = (body) =>
  (body.payment_method != null && typeof body.payment_method !== "string") ||
  (body.reference != null && typeof body.reference !== "string") ||
  (body.payment_reference != null &&
    typeof body.payment_reference !== "string");

const createInitialPayment = async (
  subscription,
  amountPaid,
  body,
  transaction,
) => {
  if (amountPaid === 0) return null;

  return RadioPackageSubscriptionPayment.create(
    {
      radio_package_subscription_id: subscription.id,
      amount: (amountPaid / 100).toFixed(2),
      payment_method: body.payment_method || null,
      reference: body.reference || body.payment_reference || null,
      paid_at: body.paid_at ? new Date(body.paid_at) : new Date(),
    },
    { transaction },
  );
};

exports.createSubscription = async (req, res) => {
  let transaction;

  try {
    const subscriberId = Number(req.params.radio_subscriber_id);
    const durationId = Number(req.body.radio_package_duration_id);
    const amountPaid = toMinorUnits(req.body.amount_paid ?? 0);
    const { start_date, end_date, selected_features } = req.body;
    const memberId =
      typeof req.body.member_id === "string" && req.body.member_id.trim()
        ? req.body.member_id.trim()
        : null;

    if (
      !Number.isSafeInteger(subscriberId) ||
      subscriberId <= 0 ||
      !Number.isSafeInteger(durationId) ||
      durationId <= 0 ||
      amountPaid === null ||
      amountPaid < 0 ||
      !isValidDate(start_date) ||
      !isValidDate(end_date) ||
      !isValidDate(req.body.paid_at) ||
      (req.body.member_id != null &&
        (memberId === null || memberId.length > 6)) ||
      validatePaymentDetails(req.body) ||
      (selected_features !== undefined &&
        !isValidFeatureList(selected_features))
    ) {
      return res.status(400).json({
        message: "Invalid subscriber, duration, subscription, or payment details",
      });
    }

    transaction = await db.sequelize.transaction();

    const subscriber = await RadioSubscriber.findByPk(subscriberId, {
      transaction,
    });
    if (!subscriber) {
      await transaction.rollback();
      return res.status(404).json({ message: "Radio subscriber not found" });
    }

    if (memberId) {
      const member = await Members.findOne({
        where: { member_id: memberId },
        attributes: ["member_id"],
        transaction,
      });
      if (!member) {
        await transaction.rollback();
        return res.status(404).json({ message: "Member not found" });
      }
    }

    const duration = await RadioPackageDuration.findOne({
      where: { id: durationId, is_active: true },
      include: [
        {
          model: RadioPackage,
          as: "radio_package",
          transaction,
        },
      ],
      transaction,
    });

    if (!duration || !duration.radio_package) {
      await transaction.rollback();
      return res.status(404).json({
        message: "Active radio package duration not found",
      });
    }

    if (duration.radio_package.status !== "active") {
      await transaction.rollback();
      return res.status(400).json({
        message: "Selected radio package is inactive",
      });
    }

    const totalAmount = toMinorUnits(duration.price);
    if (totalAmount === null || amountPaid > totalAmount) {
      await transaction.rollback();
      return res.status(400).json({
        message: "Amount paid cannot exceed the selected duration price",
      });
    }

    const startDate = start_date || new Date().toISOString().slice(0, 10);
    const endDate = end_date || null;
    if (endDate && new Date(endDate) < new Date(startDate)) {
      await transaction.rollback();
      return res.status(400).json({
        message: "End date cannot be before the start date",
      });
    }

    const subscription = await RadioPackageSubscription.create(
      {
        radio_subscriber_id: subscriber.id,
        member_id: memberId,
        radio_package_duration_id: duration.id,
        duration_title: duration.title,
        selected_features: selected_features ?? duration.features,
        amount: duration.price,
        amount_paid: (amountPaid / 100).toFixed(2),
        payment_status: getPaymentStatus(amountPaid, totalAmount),
        currency: duration.radio_package.currency,
        start_date: startDate,
        end_date: endDate,
        status: "active",
      },
      { transaction },
    );

    const payment = await createInitialPayment(
      subscription,
      amountPaid,
      req.body,
      transaction,
    );

    const data = await RadioPackageSubscription.findByPk(subscription.id, {
      include: subscriptionIncludes(),
      transaction,
    });

    await transaction.commit();

    return res.status(201).json({
      message: "Radio package subscription created successfully",
      data: {
        ...data.toJSON(),
        payments: payment ? [payment] : [],
      },
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

    console.error("Create Radio Package Subscription Error:", error);
    return res.status(500).json({
      message: "Failed to create radio package subscription",
      error: error.message,
    });
  }
};

exports.getAllSubscriptions = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
    const where = {};

    if (req.query.status) where.status = req.query.status;
    if (req.query.payment_status) {
      where.payment_status = req.query.payment_status;
    }
    if (req.query.radio_subscriber_id) {
      const subscriberId = Number(req.query.radio_subscriber_id);
      if (!Number.isSafeInteger(subscriberId) || subscriberId <= 0) {
        return res.status(400).json({
          message: "A valid radio subscriber ID is required",
        });
      }
      where.radio_subscriber_id = subscriberId;
    }

    const result = await pagination(RadioPackageSubscription, {
      page,
      limit,
      where,
      order: [["created_at", "DESC"]],
      include: subscriptionIncludes(),
    });

    return res.status(200).json({
      message: "Radio package subscriptions fetched successfully",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Get Radio Package Subscriptions Error:", error);
    return res.status(500).json({
      message: "Failed to fetch radio package subscriptions",
      error: error.message,
    });
  }
};

exports.getSubscriptionsBySubscriberId = async (req, res) => {
  const subscriberId = Number(req.params.radio_subscriber_id);
  if (!Number.isSafeInteger(subscriberId) || subscriberId <= 0) {
    return res.status(400).json({
      message: "A valid radio subscriber ID is required",
    });
  }

  try {
    const subscriber = await RadioSubscriber.findByPk(subscriberId);
    if (!subscriber) {
      return res.status(404).json({ message: "Radio subscriber not found" });
    }

    const subscriptions = await RadioPackageSubscription.findAll({
      where: { radio_subscriber_id: subscriberId },
      include: subscriptionIncludes(),
      order: [["created_at", "DESC"]],
    });

    return res.status(200).json({
      message: "Radio subscriber subscriptions fetched successfully",
      data: subscriptions,
    });
  } catch (error) {
    console.error("Get Subscriber Radio Package Subscriptions Error:", error);
    return res.status(500).json({
      message: "Failed to fetch subscriber subscriptions",
      error: error.message,
    });
  }
};

exports.getSubscriptionById = async (req, res) => {
  try {
    const subscription = await RadioPackageSubscription.findByPk(
      req.params.id,
      { include: subscriptionIncludes() },
    );

    if (!subscription) {
      return res
        .status(404)
        .json({ message: "Radio package subscription not found" });
    }

    return res.status(200).json({
      message: "Radio package subscription fetched successfully",
      data: subscription,
    });
  } catch (error) {
    console.error("Get Radio Package Subscription Error:", error);
    return res.status(500).json({
      message: "Failed to fetch radio package subscription",
      error: error.message,
    });
  }
};

exports.addSubscriptionPayment = async (req, res) => {
  const amountPaid = toMinorUnits(req.body.amount);
  const paidAt = req.body.paid_at ? new Date(req.body.paid_at) : new Date();

  if (
    amountPaid === null ||
    amountPaid <= 0 ||
    !isValidDate(req.body.paid_at) ||
    Number.isNaN(paidAt.getTime()) ||
    validatePaymentDetails(req.body)
  ) {
    return res.status(400).json({
      message: "Invalid radio package subscription payment",
    });
  }

  const transaction = await db.sequelize.transaction();

  try {
    const subscription = await RadioPackageSubscription.findByPk(
      req.params.id,
      {
        transaction,
        lock: transaction.LOCK.UPDATE,
      },
    );

    if (!subscription) {
      await transaction.rollback();
      return res
        .status(404)
        .json({ message: "Radio package subscription not found" });
    }

    const totalAmount = getSubscriptionTotal(subscription);
    const currentAmountPaid = toMinorUnits(subscription.amount_paid);

    if (
      totalAmount === null ||
      currentAmountPaid === null ||
      subscription.status === "cancelled" ||
      currentAmountPaid + amountPaid > totalAmount
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message:
          subscription.status === "cancelled"
            ? "Cannot record payment for a cancelled subscription"
            : "Payment amount cannot exceed the outstanding balance",
      });
    }

    const payment = await RadioPackageSubscriptionPayment.create(
      {
        radio_package_subscription_id: subscription.id,
        amount: (amountPaid / 100).toFixed(2),
        payment_method: req.body.payment_method || null,
        reference: req.body.reference || req.body.payment_reference || null,
        paid_at: paidAt,
      },
      { transaction },
    );

    const newAmountPaid = currentAmountPaid + amountPaid;
    subscription.amount_paid = (newAmountPaid / 100).toFixed(2);
    subscription.payment_status = getPaymentStatus(
      newAmountPaid,
      totalAmount,
    );
    await subscription.save({ transaction });
    await transaction.commit();

    return res.status(201).json({
      message: "Radio package subscription payment recorded successfully",
      data: { subscription, payment },
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    console.error("Add Radio Package Subscription Payment Error:", error);
    return res.status(500).json({
      message: "Failed to record radio package subscription payment",
      error: error.message,
    });
  }
};

exports.updateNegotiatedAmount = async (req, res) => {
  const negotiatedAmount = toMinorUnits(req.body.negotiated_amount);

  if (negotiatedAmount === null || negotiatedAmount < 0) {
    return res.status(400).json({
      message: "A valid negotiated amount is required",
    });
  }

  const transaction = await db.sequelize.transaction();

  try {
    const subscription = await RadioPackageSubscription.findByPk(
      req.params.id,
      {
        transaction,
        lock: transaction.LOCK.UPDATE,
      },
    );

    if (!subscription) {
      await transaction.rollback();
      return res
        .status(404)
        .json({ message: "Radio package subscription not found" });
    }

    const amountPaid = toMinorUnits(subscription.amount_paid);
    if (amountPaid === null || negotiatedAmount < amountPaid) {
      await transaction.rollback();
      return res.status(400).json({
        message:
          "Negotiated amount cannot be less than the amount already paid",
      });
    }

    subscription.negotiated_amount = (negotiatedAmount / 100).toFixed(2);
    subscription.payment_status = getPaymentStatus(
      amountPaid,
      negotiatedAmount,
    );
    await subscription.save({ transaction });
    await transaction.commit();

    return res.status(200).json({
      message: "Negotiated amount updated successfully",
      data: subscription,
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    console.error("Update Radio Package Subscription Amount Error:", error);
    return res.status(500).json({
      message: "Failed to update negotiated amount",
      error: error.message,
    });
  }
};

exports.cancelSubscription = async (req, res) => {
  try {
    const subscription = await RadioPackageSubscription.findByPk(
      req.params.id,
    );

    if (!subscription) {
      return res
        .status(404)
        .json({ message: "Radio package subscription not found" });
    }

    if (subscription.status === "cancelled") {
      return res
        .status(400)
        .json({ message: "Subscription is already cancelled" });
    }

    subscription.status = "cancelled";
    subscription.cancelled_at = new Date();
    await subscription.save();

    return res.status(200).json({
      message: "Radio package subscription cancelled successfully",
      data: subscription,
    });
  } catch (error) {
    console.error("Cancel Radio Package Subscription Error:", error);
    return res.status(500).json({
      message: "Failed to cancel radio package subscription",
      error: error.message,
    });
  }
};
