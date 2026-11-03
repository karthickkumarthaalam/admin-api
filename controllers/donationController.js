const db = require("../models");
const stripe = require("../utils/stripe");
const { generateReference } = require("../utils/donation-reference");
const {
  sendDonationReceiptEmail,
  sendRefundInitiatedEmail,
} = require("../utils/sendEmail");
const pagination = require("../utils/pagination");
const { Op } = require("sequelize");

const { DonationCheckoutAttempt, Donation, DonationPayment } = db;

const ALLOWED_FREQUENCIES = ["one_time", "monthly"];
const ALLOWED_SOURCES = ["web", "mobile", "admin"];

const FRONTEND_URL = "https://thaalam.ch";

const sendEmailSafely = async (sendEmail, payload, emailName) => {
  try {
    await sendEmail(payload);
  } catch (error) {
    console.error(`Failed to send ${emailName} email:`, error);
  }
};

const createDonationCheckoutService = async (input) => {
  const {
    donor_name,
    email,
    member_id,
    phone,
    country,
    amount,
    currency = "CHF",
    frequency,
    is_anonymous = false,
    message,
    source = "web",
  } = input;

  if (
    typeof donor_name !== "string" ||
    !donor_name.trim() ||
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    amount == null ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) <= 0
  ) {
    const error = new Error("Invalid donation details.");
    error.statusCode = 400;
    throw error;
  }

  if (!ALLOWED_FREQUENCIES.includes(frequency)) {
    const error = new Error("Please select one-time or monthly donation.");
    error.statusCode = 400;
    throw error;
  }

  if (!ALLOWED_SOURCES.includes(source)) {
    const error = new Error("Invalid donation source.");
    error.statusCode = 400;
    throw error;
  }

  if (typeof currency !== "string" || !/^[A-Za-z]{3}$/.test(currency)) {
    const error = new Error("Invalid currency.");
    error.statusCode = 400;
    throw error;
  }

  if (typeof is_anonymous !== "boolean") {
    const error = new Error("Invalid anonymous donation setting.");
    error.statusCode = 400;
    throw error;
  }

  if (message != null && typeof message !== "string") {
    const error = new Error("Invalid donation message.");
    error.statusCode = 400;
    throw error;
  }

  if (phone != null && typeof phone !== "string") {
    const error = new Error("Invalid phone number.");
    error.statusCode = 400;
    throw error;
  }

  if (country != null && typeof country !== "string") {
    const error = new Error("Invalid country.");
    error.statusCode = 400;
    throw error;
  }

  if (!FRONTEND_URL) {
    throw new Error("FRONTEND_URL is not configured.");
  }

  const normalizedAmount = Number(amount);
  const normalizedCurrency = currency.toUpperCase();
  const normalizedEmail = email.trim().toLowerCase();

  const amountInMinorUnits = Math.round(normalizedAmount * 100);

  if (!Number.isSafeInteger(amountInMinorUnits) || amountInMinorUnits <= 0) {
    const error = new Error("Invalid donation amount.");
    error.statusCode = 400;
    throw error;
  }

  let returnUrl;

  try {
    returnUrl = new URL(FRONTEND_URL);

    if (!["https:", "http:"].includes(returnUrl.protocol)) {
      throw new Error("Invalid frontend URL protocol.");
    }

    returnUrl.searchParams.set("session_id", "{CHECKOUT_SESSION_ID}");
  } catch {
    throw new Error("FRONTEND_URL is invalid.");
  }

  const attempt = await DonationCheckoutAttempt.create({
    reference_number: generateReference("CHK"),
    member_id: member_id?.trim() || null,
    donor_name: donor_name.trim(),
    email: normalizedEmail,
    phone: phone?.trim() || null,
    country: country?.trim() || null,
    amount: normalizedAmount.toFixed(2),
    currency: normalizedCurrency,
    frequency,
    is_anonymous,
    message: message?.trim() || null,
    source,
    status: "pending",
  });

  try {
    const isMonthly = frequency === "monthly";

    const metadata = {
      checkout_attempt_id: String(attempt.id),
      checkout_reference: attempt.reference_number,
      donation_frequency: frequency,
    };

    const session = await stripe.checkout.sessions.create({
      ui_mode: "embedded",

      redirect_on_completion: "if_required",

      redirect_on_completion: "if_required",

      mode: isMonthly ? "subscription" : "payment",

      customer_email: normalizedEmail,

      line_items: [
        {
          price_data: {
            currency: normalizedCurrency.toLowerCase(),

            product_data: {
              name: isMonthly ? "Monthly Support Thaalam" : "Support Thaalam",
            },

            unit_amount: amountInMinorUnits,

            ...(isMonthly && {
              recurring: {
                interval: "month",
              },
            }),
          },

          quantity: 1,
        },
      ],

      ...(isMonthly && {
        payment_method_types: ["card"],
      }),

      metadata,

      ...(isMonthly && {
        subscription_data: {
          metadata,
        },
      }),

      return_url: returnUrl.toString(),
    });

    if (!session.client_secret) {
      throw new Error(
        "Stripe did not return an Embedded Checkout client secret.",
      );
    }

    await attempt.update({
      stripe_session_id: session.id,
      expires_at: session.expires_at
        ? new Date(session.expires_at * 1000)
        : null,
    });

    return {
      attempt_id: attempt.id,
      reference_number: attempt.reference_number,
      client_secret: session.client_secret,
    };
  } catch (error) {
    try {
      await attempt.update({
        status: "failed",
        failure_reason: error.message,
      });
    } catch (updateError) {
      console.error("Failed to update checkout attempt:", updateError);
    }

    throw error;
  }
};

exports.createDonation = async (req, res) => {
  try {
    const result = await createDonationCheckoutService(req.body);

    return res.status(201).json({
      success: true,
      message: "Checkout session created successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Create Donation Error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode === 400
          ? error.message
          : "Failed to create donation checkout.",
    });
  }
};

exports.createManualDonation = async (req, res) => {
  const {
    donor_name,
    email,
    member_id,
    phone,
    country,
    amount,
    currency = "CHF",
    frequency = "one_time",
    is_anonymous = false,
    message,
    payment_method,
  } = req.body || {};

  if (
    typeof donor_name !== "string" ||
    !donor_name.trim() ||
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    amount == null ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) <= 0 ||
    !Number.isSafeInteger(Math.round(Number(amount) * 100)) ||
    Math.round(Number(amount) * 100) <= 0
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid donation details.",
    });
  }

  if (!ALLOWED_FREQUENCIES.includes(frequency)) {
    return res.status(400).json({
      success: false,
      message: "Please select one-time or monthly donation.",
    });
  }

  if (typeof currency !== "string" || !/^[A-Za-z]{3}$/.test(currency)) {
    return res.status(400).json({
      success: false,
      message: "Invalid currency.",
    });
  }

  if (
    (member_id != null &&
      (typeof member_id !== "string" || member_id.trim().length > 6)) ||
    (phone != null && typeof phone !== "string") ||
    (country != null && typeof country !== "string") ||
    (message != null && typeof message !== "string") ||
    typeof is_anonymous !== "boolean"
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid donation details.",
    });
  }

  try {
    const paidAt = new Date();
    const data = await db.sequelize.transaction(async (transaction) => {
      const donation = await Donation.create(
        {
          reference_number: generateReference("DON"),
          member_id: member_id?.trim() || null,
          donor_name: donor_name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone?.trim() || null,
          country: country?.trim() || null,
          amount: Number(amount).toFixed(2),
          currency: currency.toUpperCase(),
          frequency,
          is_anonymous,
          message: message?.trim() || null,
          source: "admin",
          is_manual: true,
        },
        { transaction },
      );

      const payment = await DonationPayment.create(
        {
          donation_id: donation.id,
          member_id: donation.member_id,
          payment_reference: generateReference("PAY"),
          amount: donation.amount,
          currency: donation.currency,
          payment_type: "initial",
          payment_status: "paid",
          payment_method,
          is_manual: true,
          paid_at: paidAt,
        },
        { transaction },
      );

      return {
        ...donation.toJSON(),
        payments: [payment],
      };
    });

    const payment = data.payments[0];
    await sendEmailSafely(
      sendDonationReceiptEmail,
      {
        toEmail: data.email,
        donorName: data.donor_name,
        referenceNumber: data.reference_number,
        amount: payment.amount,
        currency: payment.currency,
        paymentMethod: payment.payment_method,
        donationDate: paidAt.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        }),
      },
      "donation receipt",
    );

    return res.status(201).json({
      success: true,
      message: "Manual donation created successfully.",
      data,
    });
  } catch (error) {
    console.error("Create Manual Donation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create manual donation.",
    });
  }
};

exports.updateManualDonationPayment = async (req, res) => {
  const paymentId = Number(req.params.id);
  const { payment_method, payment_status } = req.body || {};

  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    return res.status(400).json({
      success: false,
      message: "A valid payment ID is required.",
    });
  }

  if (payment_status != null && !["pending", "paid"].includes(payment_status)) {
    return res.status(400).json({
      success: false,
      message: "Provide a valid manual payment type and payment status.",
    });
  }

  try {
    const payment = await DonationPayment.findByPk(paymentId);

    if (!payment || !payment.is_manual) {
      return res.status(404).json({
        success: false,
        message: "Manual donation payment not found.",
      });
    }

    await payment.update({
      payment_method,
      ...(payment_status && {
        payment_status,
        paid_at: payment_status === "paid" ? new Date() : null,
      }),
    });

    return res.status(200).json({
      success: true,
      message: "Manual donation payment updated successfully.",
      data: payment,
    });
  } catch (error) {
    console.error("Update Manual Donation Payment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update manual donation payment.",
    });
  }
};

exports.getMonthlyDonationDashboard = async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();

    const year =
      req.query.year !== undefined ? Number(req.query.year) : currentYear;

    if (!Number.isInteger(year) || year < 2000 || year > 9998) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid year",
      });
    }

    const currency = String(req.query.currency || "CHF").toUpperCase();

    if (!/^[A-Z]{3}$/.test(currency)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid currency",
      });
    }

    const startDate = new Date(Date.UTC(year, 0, 1));
    const endDate = new Date(Date.UTC(year + 1, 0, 1));

    const dateRange = {
      [Op.gte]: startDate,
      [Op.lt]: endDate,
    };

    const months = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];

    // Successful payments only. Refunded payments are excluded.
    const paidWhere = {
      payment_status: "paid",
      currency,
      paid_at: dateRange,
    };

    // Payments marked as refunded.
    // updatedAt is an approximation until refunded_at is available.
    const refundWhere = {
      payment_status: "refunded",
      currency,
      updatedAt: dateRange,
    };

    // Qualify the column because the frequency query joins donations.
    const sumAmount = () =>
      db.sequelize.fn(
        "COALESCE",
        db.sequelize.fn("SUM", db.sequelize.col("DonationPayment.amount")),
        0,
      );

    const countRows = () =>
      db.sequelize.fn("COUNT", db.sequelize.col("DonationPayment.id"));

    const [
      paymentFrequencyTotals,
      successfulPayments,
      refundedPayments,
      oneTimeDonations,
      subscriptionsCreated,
      activeSubscriptions,
      monthlyRows,
    ] = await Promise.all([
      // Successful revenue grouped by donation type.
      DonationPayment.findAll({
        attributes: [
          [db.sequelize.col("donation.frequency"), "frequency"],
          [sumAmount(), "total_amount"],
          [countRows(), "payment_count"],
        ],
        include: [
          {
            model: Donation,
            as: "donation",
            attributes: [],
            required: true,
          },
        ],
        where: paidWhere,
        group: ["donation.frequency"],
        raw: true,
      }),

      // Total successful payments for the selected year.
      DonationPayment.findOne({
        attributes: [
          [sumAmount(), "total_amount"],
          [countRows(), "payment_count"],
        ],
        where: paidWhere,
        raw: true,
      }),

      // Refund totals for the selected year.
      DonationPayment.findOne({
        attributes: [
          [sumAmount(), "total_amount"],
          [countRows(), "payment_count"],
        ],
        where: refundWhere,
        raw: true,
      }),

      // One-time donation records created during the selected year.
      Donation.count({
        where: {
          frequency: "one_time",
          currency,
          createdAt: dateRange,
        },
      }),

      // Subscription records created during the selected year.
      Donation.count({
        where: {
          frequency: "monthly",
          currency,
          createdAt: dateRange,
        },
      }),

      Donation.count({
        where: {
          frequency: "monthly",
          currency,
          subscription_status: "active",
        },
      }),

      // Monthly revenue excludes refunded payments.
      DonationPayment.findAll({
        attributes: [
          [db.sequelize.fn("MONTH", db.sequelize.col("paid_at")), "month"],
          [sumAmount(), "total_amount"],
        ],
        where: paidWhere,
        group: [db.sequelize.fn("MONTH", db.sequelize.col("paid_at"))],
        order: [[db.sequelize.fn("MONTH", db.sequelize.col("paid_at")), "ASC"]],
        raw: true,
      }),
    ]);

    // Return amount and successful payment count by donation type.
    const getFrequencyTotal = (frequency) => {
      const row = paymentFrequencyTotals.find(
        (item) => item.frequency === frequency,
      );

      return {
        amount: Number(row?.total_amount ?? 0),
        payments: Number(row?.payment_count ?? 0),
      };
    };

    const grossAmount = Number(successfulPayments?.total_amount ?? 0);

    const refundedAmount = Number(refundedPayments?.total_amount ?? 0);

    // Always return all 12 months, including months with zero revenue.
    const monthlyTotals = months.map((month, index) => {
      const row = monthlyRows.find((item) => Number(item.month) === index + 1);

      return {
        month: index + 1,
        month_name: month,
        total_amount: Number(row?.total_amount ?? 0),
      };
    });

    return res.status(200).json({
      success: true,
      year,
      currency,

      summary: {
        total_collected: grossAmount,
        refunded_amount: refundedAmount,
        successful_payment_amount: grossAmount,
        successful_payment_count: Number(
          successfulPayments?.payment_count ?? 0,
        ),
        refunded_payment_count: Number(refundedPayments?.payment_count ?? 0),
        one_time_donation_count: oneTimeDonations,
        subscriptions_created: subscriptionsCreated,
        active_subscriptions: activeSubscriptions,
      },

      donation_types: {
        one_time: getFrequencyTotal("one_time"),
        subscriptions: getFrequencyTotal("monthly"),
      },

      monthly_totals: monthlyTotals,
    });
  } catch (error) {
    console.error("Donation dashboard analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch donation dashboard analytics",
    });
  }
};

exports.getDonations = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit, 10) || 20),
    );

    const {
      search,
      frequency,
      subscription_status,
      source,
      country,
      member_id,
      month,
      year,
      sort_by = "created_at",
      sort_order = "DESC",
    } = req.query;

    const where = {};

    if (search?.trim()) {
      const searchTerm = search.trim();

      where[Op.or] = [
        { donor_name: { [Op.like]: `%${searchTerm}%` } },
        { email: { [Op.like]: `%${searchTerm}%` } },
        { reference_number: { [Op.like]: `%${searchTerm}%` } },
      ];
    }

    if (frequency) where.frequency = frequency;
    if (subscription_status) {
      where.subscription_status = subscription_status;
    }
    if (source) where.source = source;
    if (country) where.country = country;
    if (member_id) {
      where.member_id = member_id.trim();
    }

    let startDate;
    let endDate;

    if (month !== undefined || year !== undefined) {
      const selectedMonth = Number(month);
      const selectedYear = Number(year);

      if (
        !month ||
        !year ||
        !Number.isInteger(selectedMonth) ||
        selectedMonth < 1 ||
        selectedMonth > 12 ||
        !Number.isInteger(selectedYear) ||
        selectedYear < 2000 ||
        selectedYear > 9999
      ) {
        return res.status(400).json({
          success: false,
          message: "Provide a valid month (1-12) and year.",
        });
      }

      startDate = new Date(Date.UTC(selectedYear, selectedMonth - 1, 1));
      endDate = new Date(Date.UTC(selectedYear, selectedMonth, 1));
    }

    if (startDate || endDate) {
      where.created_at = {};

      if (startDate) where.created_at[Op.gte] = startDate;
      if (endDate) where.created_at[Op.lte] = endDate;
    }

    // Never accept arbitrary column names or sort directions.
    const allowedSortFields = [
      "created_at",
      "updated_at",
      "donor_name",
      "amount",
      "frequency",
      "subscription_status",
    ];

    const safeSortBy = allowedSortFields.includes(sort_by)
      ? sort_by
      : "created_at";

    const safeSortOrder =
      String(sort_order).toUpperCase() === "ASC" ? "ASC" : "DESC";

    const result = await pagination(Donation, {
      page,
      limit,
      where,
      include: [
        {
          model: DonationPayment,
          as: "payments",
          attributes: [
            "id",
            "payment_reference",
            "amount",
            "currency",
            "payment_type",
            "payment_status",
            "payment_method",
            "payment_method",
            "is_manual",
            "paid_at",
            "created_at",
          ],
          separate: true,
          order: [["created_at", "DESC"]],
        },
      ],
      order: [[safeSortBy, safeSortOrder]],
    });

    return res.status(200).json({
      success: true,
      message: "Donations fetched successfully.",
      data: result.data,
      pagination: result.pagination,
      filters: {
        month: month ? Number(month) : null,
        year: year ? Number(year) : null,
      },
    });
  } catch (error) {
    console.error("Get Donations Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch donations.",
    });
  }
};

exports.getDonationsByMemberId = async (req, res) => {
  try {
    const memberId = req.params.member_id?.trim();

    if (!memberId || memberId.length > 6) {
      return res.status(400).json({
        success: false,
        message: "A valid member ID is required.",
      });
    }

    const donations = await Donation.findAll({
      where: {
        member_id: memberId,
      },
      include: [
        {
          model: DonationPayment,
          as: "payments",
          attributes: [
            "id",
            "member_id",
            "payment_reference",
            "amount",
            "currency",
            "payment_type",
            "payment_status",
            "payment_method",
            "is_manual",
            "paid_at",
            "receipt_url",
            "created_at",
          ],
          separate: true,
          order: [["created_at", "DESC"]],
        },
      ],
      order: [["created_at", "DESC"]],
    });

    return res.status(200).json({
      success: true,
      message: "Member donations fetched successfully.",
      data: donations,
    });
  } catch (error) {
    console.error("Get Member Donations Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch member donations.",
    });
  }
};

exports.getDonationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Donation ID is required.",
      });
    }

    const donation = await Donation.findByPk(id, {
      include: [
        {
          model: DonationPayment,
          as: "payments",
          attributes: [
            "id",
            "payment_reference",
            "amount",
            "currency",
            "payment_type",
            "payment_status",
            "payment_method",
            "is_manual",
            "paid_at",
            "created_at",
          ],
          separate: true,
          order: [["created_at", "DESC"]],
        },
      ],
    });

    if (!donation) {
      return res.status(404).json({
        success: false,
        message: "Donation not found.",
      });
    }

    const paymentSummary = await DonationPayment.findOne({
      where: {
        donation_id: donation.id,
      },
      attributes: [
        [
          db.sequelize.fn(
            "COALESCE",
            db.sequelize.fn(
              "SUM",
              db.sequelize.literal(
                "CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END",
              ),
            ),
            0,
          ),
          "successful_payments",
        ],
        [
          db.sequelize.fn(
            "COALESCE",
            db.sequelize.fn(
              "SUM",
              db.sequelize.literal(
                "CASE WHEN payment_status = 'paid' THEN amount ELSE 0 END",
              ),
            ),
            0,
          ),
          "total_donated_amount",
        ],
        [
          db.sequelize.fn(
            "COALESCE",
            db.sequelize.fn(
              "SUM",
              db.sequelize.literal(
                "CASE WHEN payment_status = 'refunded' THEN 1 ELSE 0 END",
              ),
            ),
            0,
          ),
          "refunded_payments",
        ],
      ],
      raw: true,
    });

    return res.status(200).json({
      success: true,
      message: "Donation fetched successfully.",
      data: {
        ...donation.toJSON(),
        statistics: {
          successful_payments: Number(paymentSummary?.successful_payments || 0),
          total_donated_amount: Number(
            paymentSummary?.total_donated_amount || 0,
          ),
          refunded_payments: Number(paymentSummary?.refunded_payments || 0),
        },
      },
    });
  } catch (error) {
    console.error("Get Donation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch donation.",
    });
  }
};

exports.cancelSubscription = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Donation ID is required.",
      });
    }

    const donation = await Donation.findByPk(id);

    if (!donation) {
      return res.status(404).json({
        success: false,
        message: "Donation not found.",
      });
    }

    if (donation.frequency !== "monthly") {
      return res.status(400).json({
        success: false,
        message: "Only monthly donations can be cancelled.",
      });
    }

    if (!donation.stripe_subscription_id) {
      return res.status(400).json({
        success: false,
        message: "Stripe subscription not found.",
      });
    }

    const subscription = await stripe.subscriptions.retrieve(
      donation.stripe_subscription_id,
    );

    if (subscription.status === "canceled") {
      return res.status(400).json({
        success: false,
        message: "Subscription is already cancelled.",
      });
    }

    await stripe.subscriptions.cancel(subscription.id);

    return res.status(200).json({
      success: true,
      message: "Subscription cancellation requested successfully.",
    });
  } catch (error) {
    console.error("Cancel Subscription Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel subscription.",
    });
  }
};

exports.refundDonationPayment = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await DonationPayment.findByPk(id, {
      include: [
        {
          model: Donation,
          as: "donation",
        },
      ],
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Donation payment not found.",
      });
    }

    if (payment.payment_status === "refunded") {
      return res.status(400).json({
        success: false,
        message: "Donation payment has already been refunded.",
      });
    }

    if (payment.payment_status !== "paid") {
      return res.status(400).json({
        success: false,
        message: "Only paid donations can be refunded.",
      });
    }

    if (!payment.stripe_payment_intent_id) {
      return res.status(400).json({
        success: false,
        message: "Stripe payment information not found.",
      });
    }

    if (!payment.donation) {
      return res.status(404).json({
        success: false,
        message: "Associated donation not found.",
      });
    }

    if (req.body.amount !== undefined) {
      const requestedAmount = Number(req.body.amount);
      const fullAmount = Number(payment.amount);

      if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
        return res.status(400).json({
          success: false,
          message: "Refund amount must be a positive number.",
        });
      }

      if (Math.round(requestedAmount * 100) !== Math.round(fullAmount * 100)) {
        return res.status(400).json({
          success: false,
          message: "Partial refunds are not supported yet.",
        });
      }
    }

    const refund = await stripe.refunds.create({
      payment_intent: payment.stripe_payment_intent_id,
    });

    await sendEmailSafely(
      sendRefundInitiatedEmail,
      {
        toEmail: payment.donation.email,
        donorName: payment.donation.donor_name,
        paymentReference: payment.payment_reference,
        refundId: refund.id,
        amount: refund.amount / 100,
        currency: refund.currency.toUpperCase(),
        paymentMethod: payment.payment_method,
      },
      "refund initiated",
    );

    return res.status(200).json({
      success: true,
      message: "Refund request submitted successfully.",
      data: {
        refund_id: refund.id,
        status: refund.status,
      },
    });
  } catch (error) {
    console.error("Refund Donation Payment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to initiate refund.",
    });
  }
};
