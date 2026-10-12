const { Op } = require("sequelize");
const db = require("../models");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const { sendSponsorshipEmail } = require("../utils/sendEmail");

const { Sponsor, SponsorPackage, Sponsorship, SponsorshipPayment } = db;

const notifySponsorship = async (sponsorship, status, payment, detail) => {
  if (!sponsorship?.sponsor?.email) return;
  try {
    await sendSponsorshipEmail({
      toEmail: sponsorship.sponsor.email,
      sponsorName: sponsorship.sponsor.name,
      packageName: sponsorship.sponsor_package?.name,
      amount: payment?.amount ?? sponsorship.amount,
      currency: payment?.currency ?? sponsorship.currency,
      billingInterval: sponsorship.billing_interval,
      status,
      paymentReference: payment?.payment_reference,
      detail,
    });
  } catch (error) {
    console.error(`Failed to send sponsorship ${status} email:`, error);
  }
};

const sponsorshipEmailInclude = [
  { model: Sponsor, as: "sponsor" },
  { model: SponsorPackage, as: "sponsor_package" },
];

exports.createSponsorshipCheckout = async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const { sponsor_id } = req.params;
    const {
      sponsor_package_id,
      billing_interval,
      currency,
      start_date,
      end_date,
      success_url,
      cancel_url,
    } = req.body;

    if (
      !sponsor_package_id ||
      !billing_interval ||
      !success_url ||
      !cancel_url
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message:
          "Package, billing interval, success URL and cancel URL are required",
      });
    }

    if (!["monthly", "yearly"].includes(billing_interval)) {
      await transaction.rollback();
      return res.status(400).json({ message: "Invalid billing interval" });
    }

    const [sponsor, sponsorPackage] = await Promise.all([
      Sponsor.findByPk(sponsor_id, { transaction }),
      SponsorPackage.findByPk(sponsor_package_id, { transaction }),
    ]);

    if (!sponsor) {
      await transaction.rollback();
      return res.status(404).json({ message: "Sponsor not found" });
    }

    if (!sponsorPackage) {
      await transaction.rollback();
      return res.status(404).json({ message: "Sponsor package not found" });
    }

    if (sponsorPackage.status !== "active") {
      await transaction.rollback();
      return res
        .status(400)
        .json({ message: "Selected sponsor package is inactive" });
    }

    const activeSponsorship = await Sponsorship.findOne({
      where: { sponsor_id, status: ["active", "pending_payment"] },
      transaction,
    });

    if (activeSponsorship) {
      await transaction.rollback();
      return res.status(409).json({
        message: "Sponsor already has an active or pending sponsorship",
        data: { sponsorship_id: activeSponsorship.id },
      });
    }

    const sponsorshipCurrency = (
      currency || sponsorPackage.currency
    ).toUpperCase();
    const amount =
      billing_interval === "monthly"
        ? sponsorPackage.monthly_price
        : sponsorPackage.yearly_price;
    const sponsorshipStartDate =
      start_date || new Date().toISOString().slice(0, 10);
    const stripeSuccessUrl = success_url.includes("?")
      ? `${success_url}&session_id={CHECKOUT_SESSION_ID}`
      : `${success_url}?session_id={CHECKOUT_SESSION_ID}`;

    const customer = await stripe.customers.create({
      name: sponsor.name,
      email: sponsor.email,
      phone: sponsor.phone,
      metadata: { sponsor_id: String(sponsor.id) },
    });

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customer.id,
      line_items: [
        {
          price_data: {
            currency: sponsorshipCurrency.toLowerCase(),
            product_data: { name: sponsorPackage.name },
            unit_amount: Math.round(Number(amount) * 100),
            recurring: {
              interval: billing_interval === "monthly" ? "month" : "year",
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        sponsor_id: String(sponsor.id),
        sponsor_package_id: String(sponsorPackage.id),
        billing_interval,
      },
      subscription_data: {
        metadata: {
          sponsor_id: String(sponsor.id),
          sponsor_package_id: String(sponsorPackage.id),
          billing_interval,
        },
      },
      success_url: stripeSuccessUrl,
      cancel_url,
    });

    const sponsorship = await Sponsorship.create(
      {
        sponsor_id,
        sponsor_package_id,
        billing_interval,
        amount,
        currency: sponsorshipCurrency,
        start_date: sponsorshipStartDate,
        end_date: end_date || null,
        current_period_start: new Date(),
        status: "pending_payment",
        payment_status: "pending",
        stripe_customer_id: customer.id,
        stripe_checkout_session_id: session.id,
      },
      { transaction },
    );

    await SponsorshipPayment.create(
      {
        sponsorship_id: sponsorship.id,
        payment_reference: `SP-${Date.now()}-${sponsorship.id}`,
        amount,
        currency: sponsorshipCurrency,
        payment_type: "initial",
        payment_status: "pending",
        stripe_checkout_session_id: session.id,
      },
      { transaction },
    );

    await transaction.commit();

    return res.status(201).json({
      message: "Sponsorship checkout session created successfully",
      data: {
        sponsorship_id: sponsorship.id,
        checkout_url: session.url,
        checkout_session_id: session.id,
      },
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    console.error("Create Sponsorship Checkout Error:", error);
    return res.status(500).json({
      message: "Failed to create sponsorship checkout session",
      error: error.message,
    });
  }
};

exports.sponsorshipWebhookHandler = async (req, res) => {
  const signature = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (error) {
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const transaction = await db.sequelize.transaction();

      try {
        const payment = await SponsorshipPayment.findOne({
          where: { stripe_checkout_session_id: session.id },
          include: [{ model: Sponsorship, as: "sponsorship" }],
          transaction,
        });

        if (!payment) {
          await transaction.rollback();
          return res.json({ received: true });
        }
        const wasAlreadyPaid = payment.payment_status === "paid";

        const paymentIntent = session.payment_intent
          ? await stripe.paymentIntents.retrieve(session.payment_intent)
          : null;
        const charge = paymentIntent?.latest_charge
          ? await stripe.charges.retrieve(paymentIntent.latest_charge)
          : null;
        const paidAt = charge?.created
          ? new Date(charge.created * 1000)
          : new Date();

        await payment.update(
          {
            payment_status: "paid",
            payment_method: paymentIntent?.payment_method_types?.[0] || null,
            stripe_payment_intent_id: paymentIntent?.id || null,
            stripe_charge_id: charge?.id || null,
            receipt_url: charge?.receipt_url || null,
            paid_at: paidAt,
          },
          { transaction },
        );

        await payment.sponsorship.update(
          {
            status: "active",
            payment_status: "paid",
            payment_method: paymentIntent?.payment_method_types?.[0] || "card",
            stripe_customer_id: session.customer,
            stripe_subscription_id: session.subscription,
            current_period_start: paidAt,
          },
          { transaction },
        );

        const sponsorshipForEmail = await Sponsorship.findByPk(
          payment.sponsorship_id,
          { include: sponsorshipEmailInclude, transaction },
        );
        if (!wasAlreadyPaid && session.mode !== "subscription") {
          await notifySponsorship(
            sponsorshipForEmail,
            "payment received",
            payment,
          );
        }

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    } else if (event.type === "checkout.session.expired") {
      const payment = await SponsorshipPayment.findOne({
        where: { stripe_checkout_session_id: event.data.object.id },
        include: [
          {
            model: Sponsorship,
            as: "sponsorship",
            include: sponsorshipEmailInclude,
          },
        ],
      });
      await SponsorshipPayment.update(
        { payment_status: "cancelled" },
        { where: { stripe_checkout_session_id: event.data.object.id } },
      );
      await Sponsorship.update(
        {
          status: "cancelled",
          payment_status: "failed",
          cancelled_at: new Date(),
        },
        { where: { stripe_checkout_session_id: event.data.object.id } },
      );
      if (payment)
        await notifySponsorship(
          payment.sponsorship,
          "checkout expired",
          payment,
        );
    } else if (event.type === "invoice.paid") {
      const invoice = event.data.object;
      const transaction = await db.sequelize.transaction();

      try {
        const sponsorship = await Sponsorship.findOne({
          where: { stripe_subscription_id: invoice.subscription },
          include: [{ model: SponsorshipPayment, as: "payments" }],
          transaction,
        });

        if (sponsorship && invoice.payment_intent) {
          const paymentIntent = await stripe.paymentIntents.retrieve(
            invoice.payment_intent,
          );
          const charge = paymentIntent.latest_charge
            ? await stripe.charges.retrieve(paymentIntent.latest_charge)
            : null;
          const payment =
            sponsorship.payments.find(
              (item) => item.stripe_invoice_id === invoice.id,
            ) ||
            (invoice.billing_reason === "subscription_create"
              ? sponsorship.payments.find(
                  (item) =>
                    item.payment_type === "initial" &&
                    item.payment_status === "pending",
                )
              : null);
          const wasAlreadyPaid = payment?.payment_status === "paid";
          let processedPayment = payment;

          const paymentData = {
            amount: Number(invoice.amount_paid) / 100,
            currency: invoice.currency.toUpperCase(),
            payment_status: "paid",
            payment_method: paymentIntent.payment_method_types?.[0] || "card",
            stripe_invoice_id: invoice.id,
            stripe_payment_intent_id: paymentIntent.id,
            stripe_charge_id: charge?.id || null,
            receipt_url: charge?.receipt_url || null,
            paid_at: new Date(
              (charge?.created || invoice.status_transitions.paid_at) * 1000,
            ),
          };

          if (payment) {
            await payment.update(paymentData, { transaction });
          } else {
            processedPayment = await SponsorshipPayment.create(
              {
                sponsorship_id: sponsorship.id,
                payment_reference: `SP-${Date.now()}-${sponsorship.id}`,
                payment_type: "recurring",
                ...paymentData,
              },
              { transaction },
            );
          }

          await sponsorship.update(
            {
              status: "active",
              payment_status: "paid",
              current_period_start: invoice.period_start
                ? new Date(invoice.period_start * 1000)
                : new Date(),
              current_period_end: invoice.period_end
                ? new Date(invoice.period_end * 1000)
                : null,
            },
            { transaction },
          );
          const sponsorshipForEmail = await Sponsorship.findByPk(
            sponsorship.id,
            {
              include: sponsorshipEmailInclude,
              transaction,
            },
          );
          if (!wasAlreadyPaid) {
            await notifySponsorship(
              sponsorshipForEmail,
              invoice.billing_reason === "subscription_create"
                ? "sponsorship activated"
                : "renewal received",
              processedPayment,
            );
          }
        }

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    } else if (event.type === "charge.refunded") {
      const charge = event.data.object;
      const transaction = await db.sequelize.transaction();

      try {
        const payment = await SponsorshipPayment.findOne({
          where: { stripe_payment_intent_id: charge.payment_intent },
          include: [{ model: Sponsorship, as: "sponsorship" }],
          transaction,
        });

        if (payment && charge.amount_refunded >= charge.amount) {
          await payment.update({ payment_status: "refunded" }, { transaction });
          await payment.sponsorship.update(
            {
              payment_status: "refunded",
              status: "cancelled",
              cancelled_at: payment.sponsorship.cancelled_at || new Date(),
              cancel_at_period_end: false,
            },
            { transaction },
          );
          const sponsorshipForEmail = await Sponsorship.findByPk(
            payment.sponsorship_id,
            {
              include: sponsorshipEmailInclude,
              transaction,
            },
          );
          await notifySponsorship(
            sponsorshipForEmail,
            "refund completed",
            payment,
          );
        }

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    } else if (event.type === "refund.failed") {
      const refund = event.data.object;
      const payment = await SponsorshipPayment.findOne({
        where: { stripe_payment_intent_id: refund.payment_intent },
        include: [
          {
            model: Sponsorship,
            as: "sponsorship",
            include: sponsorshipEmailInclude,
          },
        ],
      });
      await SponsorshipPayment.update(
        { failure_reason: refund.failure_reason || "Stripe refund failed" },
        { where: { stripe_payment_intent_id: refund.payment_intent } },
      );
      if (payment)
        await notifySponsorship(
          payment.sponsorship,
          "refund failed",
          payment,
          refund.failure_reason,
        );
    } else if (event.type === "invoice.payment_failed") {
      const invoice = event.data.object;
      const sponsorship = await Sponsorship.findOne({
        where: { stripe_subscription_id: invoice.subscription },
        include: sponsorshipEmailInclude,
      });
      await Sponsorship.update(
        { status: "past_due", payment_status: "failed" },
        { where: { stripe_subscription_id: invoice.subscription } },
      );
      if (sponsorship)
        await notifySponsorship(
          sponsorship,
          "payment failed",
          null,
          invoice.last_finalization_error?.message,
        );
    } else if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object;
      const sponsorship = await Sponsorship.findOne({
        where: { stripe_subscription_id: subscription.id },
        include: sponsorshipEmailInclude,
      });
      if (sponsorship && sponsorship.status !== "cancelled") {
        await sponsorship.update({
          status: "cancelled",
          cancelled_at: new Date(),
          cancel_at_period_end: false,
        });
        await notifySponsorship(sponsorship, "cancelled");
      }
    }

    return res.json({ received: true });
  } catch (error) {
    console.error("Sponsorship webhook error:", error);
    return res
      .status(500)
      .json({ message: "Failed to process sponsorship webhook" });
  }
};

exports.createSponsorship = async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const { sponsor_id } = req.params;
    const {
      sponsor_package_id,
      billing_interval,
      currency = "CHF",
      start_date,
      end_date,
      payment_method,
      payment_status = "paid",
      payment_date,
    } = req.body;

    if (
      !sponsor_package_id ||
      !billing_interval ||
      !start_date ||
      !payment_method
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Package, billing interval, start date and payment method are required",
      });
    }

    if (!["monthly", "yearly"].includes(billing_interval)) {
      await transaction.rollback();

      return res.status(400).json({
        message: "Invalid billing interval",
      });
    }

    const sponsor = await Sponsor.findByPk(sponsor_id, {
      transaction,
    });

    if (!sponsor) {
      await transaction.rollback();

      return res.status(404).json({
        message: "Sponsor not found",
      });
    }

    const sponsorPackage = await SponsorPackage.findByPk(sponsor_package_id, {
      transaction,
    });

    if (!sponsorPackage) {
      await transaction.rollback();

      return res.status(404).json({
        message: "Sponsor package not found",
      });
    }

    if (sponsorPackage.status !== "active") {
      await transaction.rollback();

      return res.status(400).json({
        message: "Selected sponsor package is inactive",
      });
    }

    const sponsorshipAmount =
      billing_interval === "monthly"
        ? sponsorPackage.monthly_price
        : sponsorPackage.yearly_price;

    const activeSponsorship = await Sponsorship.findOne({
      where: {
        sponsor_id,
        status: "active",
      },
      transaction,
    });

    if (activeSponsorship) {
      await transaction.rollback();

      return res.status(409).json({
        message: "Sponsor already has an active sponsorship",
        data: {
          sponsorship_id: activeSponsorship.id,
        },
      });
    }

    const sponsorship = await Sponsorship.create(
      {
        sponsor_id,
        sponsor_package_id,
        billing_interval,

        amount: sponsorshipAmount,
        currency: currency || sponsorPackage.currency,

        start_date,
        end_date: end_date || null,

        current_period_start: start_date,
        current_period_end: end_date || null,

        source: "admin",

        status: "active",
        payment_status: payment_status === "paid" ? "paid" : "pending",

        payment_method,
      },
      {
        transaction,
      },
    );

    await SponsorshipPayment.create(
      {
        sponsorship_id: sponsorship.id,

        payment_reference: `SP-${Date.now()}-${sponsorship.id}`,

        amount: sponsorshipAmount,

        currency: currency || sponsorPackage.currency,

        payment_type: "initial",

        payment_status: payment_status === "paid" ? "paid" : "pending",

        payment_method,

        paid_at: payment_status === "paid" ? payment_date || new Date() : null,
      },
      {
        transaction,
      },
    );

    await transaction.commit();

    if (payment_status === "paid") {
      const sponsorshipForEmail = await Sponsorship.findByPk(sponsorship.id, {
        include: sponsorshipEmailInclude,
      });
      const initialPayment = await SponsorshipPayment.findOne({
        where: { sponsorship_id: sponsorship.id },
        order: [["created_at", "ASC"]],
      });
      await notifySponsorship(
        sponsorshipForEmail,
        "sponsorship created",
        initialPayment,
      );
    }

    return res.status(201).json({
      message: "Sponsorship created successfully",
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    return res.status(500).json({
      message: "Failed to create sponsorship",
      error: error.message,
    });
  }
};

exports.cancelSponsorship = async (req, res) => {
  try {
    const { id } = req.params;

    const sponsorship = await Sponsorship.findByPk(id);

    if (!sponsorship) {
      return res.status(404).json({
        message: "Sponsorship not found",
      });
    }

    if (sponsorship.status === "cancelled") {
      return res.status(400).json({
        message: "Sponsorship is already cancelled",
      });
    }

    if (sponsorship.stripe_subscription_id) {
      const subscription = await stripe.subscriptions.retrieve(
        sponsorship.stripe_subscription_id,
      );

      if (!["canceled", "incomplete_expired"].includes(subscription.status)) {
        await stripe.subscriptions.cancel(sponsorship.stripe_subscription_id);
      }
    }

    sponsorship.status = "cancelled";
    sponsorship.cancelled_at = new Date();
    sponsorship.cancel_at_period_end = false;

    await sponsorship.save();

    const sponsorshipForEmail = await Sponsorship.findByPk(id, {
      include: sponsorshipEmailInclude,
    });
    await notifySponsorship(sponsorshipForEmail, "cancelled");

    return res.status(200).json({
      message: "Sponsorship cancelled successfully",
      data: sponsorship,
    });
  } catch (error) {
    console.error("Cancel Sponsorship Error:", error);

    return res.status(500).json({
      message: "Failed to cancel sponsorship",
      error: error.message,
    });
  }
};

exports.refundSponsorshipPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const payment = await SponsorshipPayment.findByPk(id, {
      include: [{ model: Sponsorship, as: "sponsorship" }],
    });

    if (!payment) {
      return res.status(404).json({ message: "Sponsorship payment not found" });
    }

    if (payment.payment_status === "refunded") {
      return res
        .status(400)
        .json({ message: "Sponsorship payment is already refunded" });
    }

    if (payment.payment_status !== "paid") {
      return res
        .status(400)
        .json({ message: "Only paid sponsorship payments can be refunded" });
    }

    if (!payment.stripe_payment_intent_id) {
      return res.status(400).json({
        message: "Stripe payment intent not found for this sponsorship payment",
      });
    }

    const requestedAmount =
      req.body.amount == null ? null : Number(req.body.amount);

    if (
      requestedAmount !== null &&
      (!Number.isFinite(requestedAmount) ||
        requestedAmount <= 0 ||
        requestedAmount > Number(payment.amount))
    ) {
      return res.status(400).json({ message: "Invalid refund amount" });
    }

    if (payment.sponsorship.stripe_subscription_id) {
      const subscription = await stripe.subscriptions.retrieve(
        payment.sponsorship.stripe_subscription_id,
      );

      if (!["canceled", "incomplete_expired"].includes(subscription.status)) {
        await stripe.subscriptions.cancel(
          payment.sponsorship.stripe_subscription_id,
        );
      }
    }

    const refund = await stripe.refunds.create({
      payment_intent: payment.stripe_payment_intent_id,
      ...(requestedAmount !== null && {
        amount: Math.round(requestedAmount * 100),
      }),
      reason: "requested_by_customer",
    });

    if (refund.status === "succeeded" || refund.status === "pending") {
      await payment.update({ payment_status: "refunded" });
      await payment.sponsorship.update({
        status: "cancelled",
        payment_status: "refunded",
        cancelled_at: new Date(),
        cancel_at_period_end: false,
      });
    }

    await notifySponsorship(
      await Sponsorship.findByPk(payment.sponsorship_id, {
        include: sponsorshipEmailInclude,
      }),
      "refund initiated",
      payment,
    );

    return res.status(200).json({
      message: "Sponsorship payment refund initiated successfully",
      data: { refund_id: refund.id, status: refund.status },
    });
  } catch (error) {
    console.error("Refund Sponsorship Payment Error:", error);
    return res.status(500).json({
      message: "Failed to refund sponsorship payment",
      error: error.message,
    });
  }
};

exports.getAllSponsorships = async (req, res) => {
  try {
    const page = parseInt(req.query.page || 1, 10);
    const limit = parseInt(req.query.limit || 10, 10);

    const whereCondition = {};

    if (req.query.status) {
      whereCondition.status = req.query.status;
    }

    if (req.query.payment_status) {
      whereCondition.payment_status = req.query.payment_status;
    }

    if (req.query.billing_interval) {
      whereCondition.billing_interval = req.query.billing_interval;
    }

    const include = [
      {
        model: Sponsor,
        as: "sponsor",
        attributes: ["id", "name", "email", "phone", "company", "logo"],
      },
      {
        model: SponsorPackage,
        as: "sponsor_package",
        attributes: [
          "id",
          "name",
          "slug",
          "monthly_price",
          "yearly_price",
          "currency",
        ],
      },
    ];

    if (req.query.search) {
      const search = req.query.search;

      include[0].where = {
        [Op.or]: [
          {
            name: {
              [Op.like]: `%${search}%`,
            },
          },
          {
            email: {
              [Op.like]: `%${search}%`,
            },
          },
          {
            company: {
              [Op.like]: `%${search}%`,
            },
          },
        ],
      };
    }

    const result = await pagination(Sponsorship, {
      page,
      limit,
      where: whereCondition,
      include,
      order: [["created_at", "DESC"]],
    });

    return res.status(200).json({
      message: "Sponsorships fetched successfully",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Get All Sponsorships Error:", error);

    return res.status(500).json({
      message: "Failed to fetch sponsorships",
      error: error.message,
    });
  }
};

exports.getSponsorshipById = async (req, res) => {
  try {
    const { id } = req.params;

    const sponsorship = await Sponsorship.findByPk(id, {
      include: [
        {
          model: Sponsor,
          as: "sponsor",
        },
        {
          model: SponsorPackage,
          as: "sponsor_package",
          include: [
            {
              model: SponsorBenefit,
              as: "benefits",
              through: {
                attributes: ["value", "display_order"],
              },
            },
          ],
        },
        {
          model: SponsorshipPayment,
          as: "payments",
          order: [["created_at", "DESC"]],
        },
      ],
    });

    if (!sponsorship) {
      return res.status(404).json({
        message: "Sponsorship not found",
      });
    }

    return res.status(200).json({
      message: "Sponsorship fetched successfully",
      data: sponsorship,
    });
  } catch (error) {
    console.error("Get Sponsorship Error:", error);

    return res.status(500).json({
      message: "Failed to fetch sponsorship",
      error: error.message,
    });
  }
};
