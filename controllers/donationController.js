const db = require("../models");
const { Donation, DonationPayment } = db;
const { Op } = require("sequelize");
const pagination = require("../utils/pagination");
const {
  sendDonationReceiptEmail,
  sendMonthlySubscriptionActivatedEmail,
  sendMonthlyRenewalEmail,
  sendSubscriptionCancelledEmail,
  sendRefundInitiatedEmail,
  sendRefundCompletedEmail,
  sendPaymentFailedEmail,
  sendSubscriptionReactivatedEmail,
} = require("../utils/sendEmail");

const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const { randomUUID } = require("crypto");

const generateReference = (prefix) => {
  const today = new Date();
  const date = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  const id = randomUUID().replace(/-/g, "").substring(0, 8).toUpperCase();

  return `${prefix}-${date}-${id}`;
};

const formatStripeDate = (timestamp) => {
  if (!timestamp) return "Not available";

  return new Date(timestamp * 1000).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

const sendDonationEmailSafely = async (sendEmail, data, emailName) => {
  try {
    await sendEmail(data);
  } catch (error) {
    console.error(`Failed to send ${emailName} email:`, error);
  }
};

const donationEmailHandlers = {
  donation_receipt: sendDonationReceiptEmail,
  monthly_subscription_activated: sendMonthlySubscriptionActivatedEmail,
  monthly_renewal: sendMonthlyRenewalEmail,
  subscription_cancelled: sendSubscriptionCancelledEmail,
  refund_initiated: sendRefundInitiatedEmail,
  refund_completed: sendRefundCompletedEmail,
  payment_failed: sendPaymentFailedEmail,
  subscription_reactivated: sendSubscriptionReactivatedEmail,
};

const sendDonationEmailByType = async ({ emailType, payload }) => {
  const sendEmail = donationEmailHandlers[emailType];
  if (!sendEmail) {
    console.error(`Unsupported donation email type: ${emailType}`);
    return;
  }

  await sendDonationEmailSafely(sendEmail, payload, emailType);
};

exports.createDonation = async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const {
      donor_name,
      email,
      phone,
      country,
      amount,
      currency = "CHF",
      frequency = "one_time",
      is_anonymous = false,
      message,
      source = "web",
      success_url,
      cancel_url,
    } = req.body;

    if (!donor_name || !email || amount == null) {
      await transaction.rollback();

      return res.status(400).json({
        success: false,
        message: "Donor name, email and amount are required.",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      await transaction.rollback();

      return res.status(400).json({
        success: false,
        message: "Invalid email address.",
      });
    }

    if (isNaN(amount) || Number(amount) <= 0) {
      await transaction.rollback();

      return res.status(400).json({
        success: false,
        message: "Donation amount must be greater than zero.",
      });
    }

    if (!["one_time", "monthly"].includes(frequency)) {
      await transaction.rollback();

      return res.status(400).json({
        success: false,
        message: "Invalid donation frequency.",
      });
    }

    if (!["web", "mobile", "admin"].includes(source)) {
      await transaction.rollback();

      return res.status(400).json({
        success: false,
        message: "Invalid donation source.",
      });
    }

    if (!success_url || !cancel_url) {
      await transaction.rollback();

      return res.status(400).json({
        success: false,
        message: "Success URL and Cancel URL are required.",
      });
    }

    const donationReference = await generateReference("DON");

    const paymentReference = await generateReference("PAY");

    const stripeSuccessUrl = success_url.includes("?")
      ? `${success_url}&session_id={CHECKOUT_SESSION_ID}`
      : `${success_url}?session_id={CHECKOUT_SESSION_ID}`;

    const session = await stripe.checkout.sessions.create({
      mode: frequency === "monthly" ? "subscription" : "payment",

      customer_email: email,
      ...(frequency === "monthly" && {
        payment_method_collection: "always",
      }),
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),

            product_data: {
              name:
                frequency === "monthly"
                  ? "Monthly Support Thaalam"
                  : "Support Thaalam",
            },

            unit_amount: Math.round(Number(amount) * 100),

            ...(frequency === "monthly" && {
              recurring: {
                interval: "month",
              },
            }),
          },

          quantity: 1,
        },
      ],

      metadata: {
        donation_reference: donationReference,
        donor_email: email,
        donation_frequency: frequency,
      },

      success_url: stripeSuccessUrl,

      cancel_url,
    });

    const donation = await Donation.create(
      {
        reference_number: donationReference,

        donor_name,
        email,
        phone,
        country,

        amount,
        currency,

        frequency,

        is_anonymous,

        message,

        source,

        subscription_status: frequency === "monthly" ? "incomplete" : null,
      },
      { transaction },
    );

    await DonationPayment.create(
      {
        donation_id: donation.id,

        payment_reference: paymentReference,

        amount,

        currency,

        payment_type: frequency === "monthly" ? "initial" : "initial",

        payment_status: "pending",

        stripe_session_id: session.id,
      },
      {
        transaction,
      },
    );

    await transaction.commit();

    return res.status(201).json({
      success: true,
      message: "Checkout session created successfully.",
      data: {
        donation_id: donation.id,
        reference_number: donation.reference_number,
        checkout_url: session.url,
      },
    });
  } catch (error) {
    await transaction.rollback();

    console.error("Create Donation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create donation.",
      error: error.message,
    });
  }
};

exports.webhookHandler = async (req, res) => {
  const signature = req.headers["stripe-signature"];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, signature, endpointSecret);
  } catch (error) {
    console.error("Webhook signature error", error.message);
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;

        const transaction = await db.sequelize.transaction();

        try {
          const payment = await DonationPayment.findOne({
            where: {
              stripe_session_id: session.id,
            },
            include: [
              {
                model: Donation,
                as: "donation",
              },
            ],
            transaction,
          });

          if (!payment) {
            await transaction.rollback();

            console.error(`Payment not found for session: ${session.id}`);
            break;
          }

          const wasAlreadyPaid = payment.payment_status === "paid";

          let paymentMethod = null;
          let chargeId = null;
          let receiptUrl = null;
          let paidAt = new Date();
          let paymentIntentId = null;

          /**
           * Update donation information first.
           * This works for both one-time and subscriptions.
           */
          await payment.donation.update(
            {
              stripe_customer_id:
                payment.donation.stripe_customer_id || session.customer,

              stripe_subscription_id:
                payment.donation.stripe_subscription_id || session.subscription,

              subscription_status:
                payment.donation.frequency === "monthly" ? "active" : null,
            },
            { transaction },
          );

          /**
           * One-time payment
           */
          if (session.mode === "payment" && session.payment_intent) {
            const paymentIntent = await stripe.paymentIntents.retrieve(
              session.payment_intent,
            );

            paymentIntentId = paymentIntent.id;

            if (paymentIntent.payment_method) {
              const paymentMethodDetails = await stripe.paymentMethods.retrieve(
                paymentIntent.payment_method,
              );

              paymentMethod = paymentMethodDetails.type;
            }

            if (paymentIntent.latest_charge) {
              const charge = await stripe.charges.retrieve(
                paymentIntent.latest_charge,
              );

              chargeId = charge.id;
              receiptUrl = charge.receipt_url;
              paidAt = new Date(charge.created * 1000);
            }

            await payment.update(
              {
                payment_status: "paid",

                payment_method: paymentMethod,

                stripe_payment_intent_id: paymentIntentId,

                stripe_charge_id: chargeId,

                receipt_url: receiptUrl,

                paid_at: paidAt,
              },
              { transaction },
            );
          }

          /**
           * Subscription checkout
           *
           * PaymentIntent is NULL here.
           * invoice.paid will create/update the payment.
           */
          if (session.mode === "subscription") {
            await payment.update(
              {
                payment_status: "paid",
              },
              { transaction },
            );
          }

          if (session.mode === "payment" && !wasAlreadyPaid) {
            await sendDonationEmailByType({
              emailType: "donation_receipt",
              payload: {
                toEmail: payment.donation.email,
                donorName: payment.donation.donor_name,
                referenceNumber: payment.donation.reference_number,
                amount: payment.amount,
                currency: payment.currency,
                paymentMethod,
                donationDate: formatStripeDate(
                  Math.floor(paidAt.getTime() / 1000),
                ),
              },
              dedupeKey: `donation-receipt:${session.id}`,
              transaction,
            });
          }

          await transaction.commit();

          break;
        } catch (error) {
          await transaction.rollback();

          console.error("checkout.session.completed webhook error:", error);

          throw error;
        }
      }

      case "checkout.session.expired": {
        const session = event.data.object;

        await DonationPayment.update(
          {
            payment_status: "cancelled",
          },
          {
            where: {
              stripe_session_id: session.id,
            },
          },
        );

        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object;

        await DonationPayment.update(
          {
            payment_status: "failed",
            failure_reason: paymentIntent.last_payment_error?.message ?? null,
          },
          {
            where: {
              stripe_payment_intent_id: paymentIntent.id,
            },
          },
        );

        break;
      }

      case "charge.refunded": {
        const charge = event.data.object;
        const transaction = await db.sequelize.transaction();

        try {
          const payment = await DonationPayment.findOne({
            where: {
              [Op.or]: [
                { stripe_charge_id: charge.id },
                { stripe_payment_intent_id: charge.payment_intent },
              ],
            },
            include: [{ model: Donation, as: "donation" }],
            lock: transaction.LOCK.UPDATE,
            transaction,
          });

          if (!payment || payment.payment_status === "refunded") {
            await transaction.rollback();
            break;
          }

          await payment.update({ payment_status: "refunded" }, { transaction });

          if (payment.donation) {
            const refund = charge.refunds?.data?.[0];
            await sendDonationEmailByType({
              emailType: "refund_completed",
              payload: {
                toEmail: payment.donation.email,
                donorName: payment.donation.donor_name,
                paymentReference: payment.payment_reference,
                refundId: refund?.id || charge.id,
                amount: (charge.amount_refunded || charge.amount) / 100,
                currency: charge.currency.toUpperCase(),
                paymentMethod: payment.payment_method,
                refundedAt: formatStripeDate(charge.created),
              },
              dedupeKey: `refund-completed:${refund?.id || charge.id}`,
              transaction,
            });
          }

          await transaction.commit();
        } catch (error) {
          await transaction.rollback();
          throw error;
        }

        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object;
        const transaction = await db.sequelize.transaction();

        try {
          const donation = await Donation.findOne({
            where: { stripe_subscription_id: subscription.id },
            lock: transaction.LOCK.UPDATE,
            transaction,
          });

          if (!donation) {
            await transaction.rollback();
            break;
          }

          const previousStripeStatus = event.data.previous_attributes?.status;
          const statusMap = {
            active: "active",
            past_due: "past_due",
            unpaid: "unpaid",
            incomplete: "incomplete",
            incomplete_expired: "cancelled",
            canceled: "cancelled",
            paused: "past_due",
            trialing: "active",
          };

          await donation.update(
            {
              subscription_status:
                statusMap[subscription.status] ?? "cancelled",
            },
            { transaction },
          );

          if (
            subscription.status === "active" &&
            ["past_due", "unpaid"].includes(previousStripeStatus)
          ) {
            await sendDonationEmailByType({
              emailType: "subscription_reactivated",
              payload: {
                toEmail: donation.email,
                donorName: donation.donor_name,
                amount: donation.amount,
                currency: donation.currency,
                paymentMethod: "your saved payment method",
                nextBillingDate: formatStripeDate(
                  subscription.items?.data?.[0]?.current_period_end,
                ),
              },
              dedupeKey: `subscription-reactivated:${subscription.id}:${event.id}`,
              transaction,
            });
          }

          await transaction.commit();
        } catch (error) {
          await transaction.rollback();
          throw error;
        }

        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        const transaction = await db.sequelize.transaction();

        try {
          const donation = await Donation.findOne({
            where: { stripe_subscription_id: subscription.id },
            lock: transaction.LOCK.UPDATE,
            transaction,
          });

          if (!donation) {
            await transaction.rollback();
            break;
          }

          const wasAlreadyCancelled =
            donation.subscription_status === "cancelled";
          await donation.update(
            { subscription_status: "cancelled" },
            { transaction },
          );

          if (!wasAlreadyCancelled) {
            await sendDonationEmailByType({
              emailType: "subscription_cancelled",
              payload: {
                toEmail: donation.email,
                donorName: donation.donor_name,
                subscriptionId: subscription.id,
                monthlyAmount: donation.amount,
                currency: donation.currency,
                cancelledDate: formatStripeDate(subscription.canceled_at),
              },
              dedupeKey: `subscription-cancelled:${subscription.id}`,
              transaction,
            });
          }

          await transaction.commit();
        } catch (error) {
          await transaction.rollback();
          throw error;
        }

        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object;

        let paymentMethod = null;
        let chargeId = null;
        let receiptUrl = null;

        if (invoice.payment_intent) {
          const paymentIntent = await stripe.paymentIntents.retrieve(
            invoice.payment_intent,
          );

          if (paymentIntent.payment_method) {
            const paymentMethodDetails = await stripe.paymentMethods.retrieve(
              paymentIntent.payment_method,
            );

            paymentMethod = paymentMethodDetails.type;
          }

          if (paymentIntent.latest_charge) {
            const charge = await stripe.charges.retrieve(
              paymentIntent.latest_charge,
            );

            chargeId = charge.id;
            receiptUrl = charge.receipt_url;
          }
        }

        const existingPayment = await DonationPayment.findOne({
          where: {
            stripe_invoice_id: invoice.id,
          },
        });

        if (existingPayment) break;

        const donation = await Donation.findOne({
          where: {
            stripe_subscription_id: invoice.subscription,
          },
        });

        if (!donation) break;

        const transaction = await db.sequelize.transaction();

        try {
          let failedPayment;

          await donation.update(
            {
              subscription_status: "past_due",
            },
            { transaction },
          );

          /**
           * First subscription payment failed
           * Update the initial payment created during Checkout.
           */
          if (invoice.billing_reason === "subscription_create") {
            const initialPayment = await DonationPayment.findOne({
              where: {
                donation_id: donation.id,
                payment_type: "initial",
              },
              order: [["created_at", "ASC"]],
              transaction,
            });

            if (initialPayment) {
              failedPayment = await initialPayment.update(
                {
                  payment_status: "failed",

                  payment_method: paymentMethod,

                  stripe_invoice_id: invoice.id,

                  stripe_payment_intent_id: invoice.payment_intent,

                  stripe_charge_id: chargeId,

                  receipt_url: receiptUrl,

                  failure_reason:
                    invoice.last_finalization_error?.message ||
                    "Recurring payment failed.",
                },
                { transaction },
              );
            }
          } else {
            /**
             * Every recurring monthly payment failure
             */
            failedPayment = await DonationPayment.create(
              {
                donation_id: donation.id,

                payment_reference: await generateReference("PAY"),

                amount: invoice.amount_due / 100,

                currency: invoice.currency.toUpperCase(),

                payment_type: "recurring",

                payment_status: "failed",

                payment_method: paymentMethod,

                stripe_invoice_id: invoice.id,

                stripe_payment_intent_id: invoice.payment_intent,

                stripe_charge_id: chargeId,

                receipt_url: receiptUrl,

                failure_reason:
                  invoice.last_finalization_error?.message ||
                  "Recurring payment failed.",
              },
              { transaction },
            );
          }

          if (failedPayment) {
            await sendDonationEmailByType({
              emailType: "payment_failed",
              payload: {
                toEmail: donation.email,
                donorName: donation.donor_name,
                amount: failedPayment.amount,
                currency: failedPayment.currency,
                paymentMethod: failedPayment.payment_method,
                failureReason: failedPayment.failure_reason,
                attemptDate: formatStripeDate(invoice.created),
              },
              dedupeKey: `payment-failed:${invoice.id}`,
              transaction,
            });
          }

          await transaction.commit();
        } catch (error) {
          await transaction.rollback();
          throw error;
        }

        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object;

        let paymentMethod = null;
        let chargeId = null;
        let receiptUrl = null;

        if (invoice.payment_intent) {
          const paymentIntent = await stripe.paymentIntents.retrieve(
            invoice.payment_intent,
          );

          if (paymentIntent.payment_method) {
            const paymentMethodDetails = await stripe.paymentMethods.retrieve(
              paymentIntent.payment_method,
            );

            paymentMethod = paymentMethodDetails.type;
          }

          if (paymentIntent.latest_charge) {
            const charge = await stripe.charges.retrieve(
              paymentIntent.latest_charge,
            );

            chargeId = charge.id;
            receiptUrl = charge.receipt_url;
          }
        }

        const existingPayment = await DonationPayment.findOne({
          where: {
            stripe_invoice_id: invoice.id,
          },
        });

        if (existingPayment) break;

        const donation = await Donation.findOne({
          where: {
            stripe_subscription_id: invoice.subscription,
          },
        });

        if (!donation) break;

        const transaction = await db.sequelize.transaction();

        try {
          let paidPayment;

          await donation.update(
            {
              subscription_status: "active",
            },
            { transaction },
          );

          /**
           * First subscription payment
           * Update the initial payment created during Checkout.
           */
          if (invoice.billing_reason === "subscription_create") {
            const initialPayment = await DonationPayment.findOne({
              where: {
                donation_id: donation.id,
                payment_type: "initial",
              },
              order: [["created_at", "ASC"]],
              transaction,
            });

            if (initialPayment) {
              paidPayment = await initialPayment.update(
                {
                  payment_status: "paid",

                  payment_method: paymentMethod,

                  stripe_invoice_id: invoice.id,

                  stripe_payment_intent_id: invoice.payment_intent,

                  stripe_charge_id: chargeId,

                  receipt_url: receiptUrl,

                  paid_at: new Date(invoice.status_transitions.paid_at * 1000),
                },
                { transaction },
              );
            }
          } else {
            /**
             * Every recurring monthly payment
             */
            paidPayment = await DonationPayment.create(
              {
                donation_id: donation.id,

                payment_reference: await generateReference("PAY"),

                amount: invoice.amount_paid / 100,

                currency: invoice.currency.toUpperCase(),

                payment_type: "recurring",

                payment_status: "paid",

                payment_method: paymentMethod,

                stripe_invoice_id: invoice.id,

                stripe_payment_intent_id: invoice.payment_intent,

                stripe_charge_id: chargeId,

                receipt_url: receiptUrl,

                paid_at: new Date(invoice.status_transitions.paid_at * 1000),
              },
              { transaction },
            );
          }

          if (paidPayment) {
            const emailData = {
              toEmail: donation.email,
              donorName: donation.donor_name,
              amount: paidPayment.amount,
              currency: paidPayment.currency,
              paymentMethod: paidPayment.payment_method,
            };

            if (invoice.billing_reason === "subscription_create") {
              await sendDonationEmailByType({
                emailType: "monthly_subscription_activated",
                payload: {
                  ...emailData,
                  subscriptionId: invoice.subscription,
                  nextBillingDate: formatStripeDate(
                    invoice.lines?.data?.[0]?.period?.end,
                  ),
                },
                dedupeKey: `monthly-subscription-activated:${invoice.id}`,
                transaction,
              });
            } else {
              await sendDonationEmailByType({
                emailType: "monthly_renewal",
                payload: {
                  ...emailData,
                  paymentDate: formatStripeDate(
                    invoice.status_transitions?.paid_at,
                  ),
                  invoiceId: invoice.id,
                  nextBillingDate: formatStripeDate(
                    invoice.lines?.data?.[0]?.period?.end,
                  ),
                },
                dedupeKey: `monthly-renewal:${invoice.id}`,
                transaction,
              });
            }
          }

          await transaction.commit();
        } catch (error) {
          await transaction.rollback();
          throw error;
        }

        break;
      }
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return res.status(200).json({
      received: true,
    });
  } catch (error) {
    console.error("Webhook Processing Error:", error);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
      error: error.message,
    });
  }
};

exports.getDonations = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    const {
      search,
      frequency,
      subscription_status,
      source,
      country,
      from_date,
      to_date,
      sort_by = "created_at",
      sort_order = "DESC",
    } = req.query;

    const where = {};

    if (search) {
      where[Op.or] = [
        {
          donor_name: {
            [Op.like]: `%${search}%`,
          },
        },
        {
          email: {
            [Op.like]: `%${search}%`,
          },
        },
        {
          reference_number: {
            [Op.like]: `%${search}%`,
          },
        },
      ];
    }

    if (frequency) {
      where.frequency = frequency;
    }

    if (subscription_status) {
      where.subscription_status = subscription_status;
    }

    if (source) {
      where.source = source;
    }

    if (country) {
      where.country = country;
    }

    if (from_date || to_date) {
      where.created_at = {};

      if (from_date) {
        where.created_at[Op.gte] = new Date(from_date);
      }

      if (to_date) {
        const endDate = new Date(to_date);
        endDate.setHours(23, 59, 59, 999);

        where.created_at[Op.lte] = endDate;
      }
    }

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
            "paid_at",
            "created_at",
          ],
          separate: true,
          order: [["created_at", "DESC"]],
        },
      ],
      order: [[sort_by, sort_order.toUpperCase()]],
    });

    const total_amount = await DonationPayment.sum("amount", {
      where: {
        payment_status: "paid",
      },
    });

    return res.status(200).json({
      success: true,
      message: "Donations fetched successfully.",
      data: result.data,
      pagination: result.pagination,
      totalDonatedAmount: total_amount || 0,
    });
  } catch (error) {
    console.error("Get Donations Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch donations.",
      error: error.message,
    });
  }
};

exports.getDonationById = async (req, res) => {
  try {
    const { id } = req.params;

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

    const paymentSummary = await DonationPayment.findAll({
      where: {
        donation_id: donation.id,
      },
      attributes: [
        [
          db.sequelize.fn(
            "COUNT",
            db.sequelize.literal(
              "CASE WHEN payment_status = 'paid' THEN 1 END",
            ),
          ),
          "successful_payments",
        ],
        [
          db.sequelize.fn(
            "SUM",
            db.sequelize.literal(
              "CASE WHEN payment_status = 'paid' THEN amount ELSE 0 END",
            ),
          ),
          "total_donated_amount",
        ],
        [
          db.sequelize.fn(
            "COUNT",
            db.sequelize.literal(
              "CASE WHEN payment_status = 'refunded' THEN 1 END",
            ),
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
          successful_payments: Number(
            paymentSummary[0]?.successful_payments || 0,
          ),
          total_donated_amount: Number(
            paymentSummary[0]?.total_donated_amount || 0,
          ),
          refunded_payments: Number(paymentSummary[0]?.refunded_payments || 0),
        },
      },
    });
  } catch (error) {
    console.error("Get Donation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch donation.",
      error: error.message,
    });
  }
};

exports.getDonationPayments = async (req, res) => {
  try {
    const { id } = req.params;

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 100;

    const donation = await Donation.findByPk(id);

    if (!donation) {
      return res.status(404).json({
        success: false,
        message: "Donation not found.",
      });
    }

    const where = {
      donation_id: id,
    };

    if (req.query.payment_status) {
      where.payment_status = req.query.payment_status;
    }

    if (req.query.payment_type) {
      where.payment_type = req.query.payment_type;
    }

    const result = await pagination(DonationPayment, {
      page,
      limit,
      where,
      order: [["created_at", "DESC"]],
    });

    return res.status(200).json({
      success: true,
      message: "Donation payment history fetched successfully.",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Get Donation Payments Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch donation payment history.",
      error: error.message,
    });
  }
};

exports.cancelSubscription = async (req, res) => {
  try {
    const { id } = req.params;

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

    if (donation.subscription_status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Subscription is already cancelled.",
      });
    }

    await stripe.subscriptions.cancel(donation.stripe_subscription_id);

    return res.status(200).json({
      success: true,
      message: "Subscription cancelled successfully.",
    });
  } catch (error) {
    console.error("Cancel Subscription Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to cancel subscription.",
      error: error.message,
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

    if (payment.payment_status === "refunded") {
      return res.status(400).json({
        success: false,
        message: "Donation payment has already been refunded.",
      });
    }

    const refundPayload = {
      payment_intent: payment.stripe_payment_intent_id,
    };

    if (req.body.amount) {
      refundPayload.amount = Math.round(Number(req.body.amount) * 100);
    }

    const refund = await stripe.refunds.create(refundPayload);

    await sendDonationEmailByType({
      emailType: "refund_initiated",
      payload: {
        toEmail: payment.donation.email,
        donorName: payment.donation.donor_name,
        paymentReference: payment.payment_reference,
        refundId: refund.id,
        amount: refund.amount / 100,
        currency: refund.currency.toUpperCase(),
        paymentMethod: payment.payment_method,
      },
      dedupeKey: `refund-initiated:${refund.id}`,
    });

    return res.status(200).json({
      success: true,
      message: "Refund has been initiated successfully.",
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
      error: error.message,
    });
  }
};
