const db = require("../models");
const stripe = require("../utils/stripe");
const { generateReference } = require("../utils/donation-reference");

const { Donation, DonationPayment, DonationCheckoutAttempt } = db;

const {
  sendDonationReceiptEmail,
  sendMonthlySubscriptionActivatedEmail,
  sendMonthlyRenewalEmail,
  sendPaymentFailedEmail,
  sendSubscriptionCancelledEmail,
  sendRefundCompletedEmail,
} = require("../utils/sendEmail");
const {
  cancelDonationSubscriptionReminders,
  scheduleDonationSubscriptionReminders,
} = require("../services/donationSubscriptionReminderService");

const formatStripeDate = (timestamp) => {
  if (!timestamp) return "Not available";

  return new Date(timestamp * 1000).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

const getSubscriptionPeriodEnd = (subscription) =>
  subscription.current_period_end ||
  subscription.items?.data?.[0]?.current_period_end ||
  null;

const sendEmailSafely = async (sendEmail, payload, emailName) => {
  try {
    await sendEmail(payload);
  } catch (error) {
    console.error(`Failed to send ${emailName} email:`, error);
  }
};

const getStripeId = (value) => {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
};

const getPaymentDetails = async (paymentIntentId) => {
  if (!paymentIntentId) {
    return {
      paymentIntentId: null,
      paymentMethod: null,
      chargeId: null,
      receiptUrl: null,
      paidAt: new Date(),
    };
  }

  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);

  let paymentMethod = null;
  let chargeId = getStripeId(intent.latest_charge);
  let receiptUrl = null;
  let paidAt = new Date();

  if (intent.payment_method) {
    const methodId = getStripeId(intent.payment_method);
    const method = await stripe.paymentMethods.retrieve(methodId);

    paymentMethod = method.type;
  }

  if (chargeId) {
    const charge = await stripe.charges.retrieve(chargeId);

    receiptUrl = charge.receipt_url || null;
    paidAt = new Date(charge.created * 1000);
  }

  return {
    paymentIntentId: intent.id,
    paymentMethod,
    chargeId,
    receiptUrl,
    paidAt,
  };
};

const findAttemptForSession = async (session, transaction) => {
  const attemptId = session.metadata?.checkout_attempt_id;

  let attempt = null;

  if (attemptId) {
    attempt = await DonationCheckoutAttempt.findByPk(attemptId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  if (!attempt) {
    attempt = await DonationCheckoutAttempt.findOne({
      where: {
        stripe_session_id: session.id,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  return attempt;
};

const confirmOneTimeDonation = async (session) => {
  if (session.payment_status !== "paid") {
    return;
  }

  const transaction = await db.sequelize.transaction();

  let emailPayload = null;

  try {
    const attempt = await findAttemptForSession(session, transaction);

    if (!attempt) {
      throw new Error(`Checkout attempt not found for session ${session.id}`);
    }

    if (attempt.donation_id) {
      await transaction.commit();
      return;
    }

    const existingPayment = await DonationPayment.findOne({
      where: {
        stripe_session_id: session.id,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (existingPayment) {
      await transaction.commit();
      return;
    }

    const paymentIntentId = getStripeId(session.payment_intent);

    const details = await getPaymentDetails(paymentIntentId);

    const donation = await Donation.create(
      {
        reference_number: generateReference("DON"),
        member_id: attempt.member_id,
        donor_name: attempt.donor_name,
        email: attempt.email,
        phone: attempt.phone,
        country: attempt.country,
        amount: attempt.amount,
        currency: attempt.currency,
        frequency: "one_time",
        is_anonymous: attempt.is_anonymous,
        message: attempt.message,
        source: attempt.source,
        stripe_customer_id: getStripeId(session.customer),
        stripe_subscription_id: null,
        subscription_status: null,
      },
      { transaction },
    );

    const payment = await DonationPayment.create(
      {
        donation_id: donation.id,
        member_id: donation.member_id,
        payment_reference: generateReference("PAY"),
        amount: attempt.amount,
        currency: attempt.currency,
        payment_type: "initial",
        payment_status: "paid",
        payment_method: details.paymentMethod,
        stripe_session_id: session.id,
        stripe_payment_intent_id: details.paymentIntentId,
        stripe_charge_id: details.chargeId,
        receipt_url: details.receiptUrl,
        paid_at: details.paidAt,
      },
      { transaction },
    );

    await attempt.update(
      {
        status: "completed",
        donation_id: donation.id,
        completed_at: new Date(),
        stripe_customer_id: getStripeId(session.customer),
        failure_reason: null,
      },
      { transaction },
    );

    emailPayload = {
      toEmail: donation.email,
      donorName: donation.donor_name,
      referenceNumber: donation.reference_number,
      amount: payment.amount,
      currency: payment.currency,
      paymentMethod: payment.payment_method,
      donationDate: formatStripeDate(
        Math.floor(payment.paid_at.getTime() / 1000),
      ),
    };

    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }

  if (emailPayload) {
    await sendEmailSafely(
      sendDonationReceiptEmail,
      emailPayload,
      "donation receipt",
    );
  }
};

const handlePaidInvoice = async (invoice) => {
  const subscriptionId = getStripeId(
    invoice.subscription || invoice.parent?.subscription_details?.subscription,
  );

  if (!subscriptionId) {
    return;
  }

  // Retrieve the subscription to access its metadata.
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);

  const attemptId = subscription.metadata?.checkout_attempt_id;

  const transaction = await db.sequelize.transaction();

  let emailData = null;
  let emailType = null;

  try {
    let attempt = null;

    if (attemptId) {
      attempt = await DonationCheckoutAttempt.findByPk(attemptId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!attempt) {
      attempt = await DonationCheckoutAttempt.findOne({
        where: {
          stripe_subscription_id: subscriptionId,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!attempt) {
      throw new Error(
        `Checkout attempt not found for subscription ${subscriptionId}`,
      );
    }

    let donation = null;

    if (attempt.donation_id) {
      donation = await Donation.findByPk(attempt.donation_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    // Support webhook delivery where invoice.paid arrives
    // before checkout.session.completed.
    if (!donation) {
      donation = await Donation.findOne({
        where: {
          stripe_subscription_id: subscriptionId,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!donation) {
      donation = await Donation.create(
        {
          reference_number: generateReference("DON"),
          member_id: attempt.member_id,
          donor_name: attempt.donor_name,
          email: attempt.email,
          phone: attempt.phone,
          country: attempt.country,
          amount: attempt.amount,
          currency: attempt.currency,
          frequency: "monthly",
          is_anonymous: attempt.is_anonymous,
          message: attempt.message,
          source: attempt.source,
          stripe_customer_id: getStripeId(subscription.customer),
          stripe_subscription_id: subscriptionId,
          subscription_status: "active",
          current_period_end: getSubscriptionPeriodEnd(subscription)
            ? new Date(getSubscriptionPeriodEnd(subscription) * 1000)
            : null,
        },
        { transaction },
      );

      await attempt.update(
        {
          donation_id: donation.id,
          stripe_customer_id: getStripeId(subscription.customer),
          stripe_subscription_id: subscriptionId,
        },
        { transaction },
      );
    }

    // One payment record per Stripe invoice.
    const existingPayment = await DonationPayment.findOne({
      where: {
        stripe_invoice_id: invoice.id,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (existingPayment) {
      // A previous failed invoice may subsequently be paid.
      if (existingPayment.payment_status !== "paid") {
        const details = await getPaymentDetails(
          getStripeId(invoice.payment_intent),
        );

        await existingPayment.update(
          {
            payment_status: "paid",
            member_id: donation.member_id,
            payment_method: details.paymentMethod,
            stripe_payment_intent_id: details.paymentIntentId,
            stripe_charge_id: details.chargeId,
            receipt_url: details.receiptUrl,
            paid_at: invoice.status_transitions?.paid_at
              ? new Date(invoice.status_transitions.paid_at * 1000)
              : details.paidAt,
            failure_reason: null,
          },
          { transaction },
        );
      }

      await donation.update(
        {
          subscription_status: "active",
          current_period_end: getSubscriptionPeriodEnd(subscription)
            ? new Date(getSubscriptionPeriodEnd(subscription) * 1000)
            : donation.current_period_end,
        },
        { transaction },
      );

      if (
        subscription.status === "active" &&
        !subscription.cancel_at_period_end
      ) {
        await scheduleDonationSubscriptionReminders({
          donation,
          subscriptionId,
          billingPeriodEnd:
            getSubscriptionPeriodEnd(subscription) ||
            invoice.lines?.data?.[0]?.period?.end,
          transaction,
        });
      } else {
        await cancelDonationSubscriptionReminders(donation.id, transaction);
      }

      await transaction.commit();
      return;
    }

    const details = await getPaymentDetails(
      getStripeId(invoice.payment_intent),
    );

    const isInitialInvoice = invoice.billing_reason === "subscription_create";

    const payment = await DonationPayment.create(
      {
        donation_id: donation.id,
        member_id: donation.member_id,
        payment_reference: generateReference("PAY"),
        amount: (invoice.amount_paid ?? 0) / 100,
        currency: invoice.currency.toUpperCase(),
        payment_type: isInitialInvoice ? "initial" : "recurring",
        payment_status: "paid",
        payment_method: details.paymentMethod,
        stripe_invoice_id: invoice.id,
        stripe_payment_intent_id: details.paymentIntentId,
        stripe_charge_id: details.chargeId,
        receipt_url: details.receiptUrl,
        paid_at: invoice.status_transitions?.paid_at
          ? new Date(invoice.status_transitions.paid_at * 1000)
          : details.paidAt,
      },
      { transaction },
    );

    await donation.update(
      {
        subscription_status: "active",
        stripe_customer_id: getStripeId(subscription.customer),
        stripe_subscription_id: subscriptionId,
        current_period_end: getSubscriptionPeriodEnd(subscription)
          ? new Date(getSubscriptionPeriodEnd(subscription) * 1000)
          : null,
      },
      { transaction },
    );

    await attempt.update(
      {
        status: "completed",
        completed_at: attempt.completed_at || new Date(),
        donation_id: donation.id,
        stripe_customer_id: getStripeId(subscription.customer),
        stripe_subscription_id: subscriptionId,
        failure_reason: null,
      },
      { transaction },
    );

    if (
      subscription.status === "active" &&
      !subscription.cancel_at_period_end
    ) {
      await scheduleDonationSubscriptionReminders({
        donation,
        subscriptionId,
        billingPeriodEnd:
          getSubscriptionPeriodEnd(subscription) ||
          invoice.lines?.data?.[0]?.period?.end,
        transaction,
      });
    } else {
      await cancelDonationSubscriptionReminders(donation.id, transaction);
    }

    const commonPayload = {
      toEmail: donation.email,
      donorName: donation.donor_name,
      amount: payment.amount,
      currency: payment.currency,
      paymentMethod: payment.payment_method,
    };

    if (isInitialInvoice) {
      emailType = "monthly subscription activated";

      emailData = {
        ...commonPayload,
        subscriptionId,
        nextBillingDate: formatStripeDate(
          invoice.lines?.data?.[0]?.period?.end,
        ),
      };
    } else {
      emailType = "monthly renewal";

      emailData = {
        ...commonPayload,
        paymentDate: formatStripeDate(invoice.status_transitions?.paid_at),
        invoiceId: invoice.id,
        nextBillingDate: formatStripeDate(
          invoice.lines?.data?.[0]?.period?.end,
        ),
      };
    }

    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }

  // Send after the transaction commits.
  if (emailData && emailType === "monthly subscription activated") {
    await sendEmailSafely(
      sendMonthlySubscriptionActivatedEmail,
      emailData,
      emailType,
    );
  } else if (emailData && emailType === "monthly renewal") {
    await sendEmailSafely(sendMonthlyRenewalEmail, emailData, emailType);
  }
};

const handleFailedInvoice = async (invoice) => {
  const subscriptionId = getStripeId(
    invoice.subscription || invoice.parent?.subscription_details?.subscription,
  );

  if (!subscriptionId) {
    return;
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);

  const attemptId = subscription.metadata?.checkout_attempt_id;

  const paymentIntentId = getStripeId(invoice.payment_intent);

  let paymentIntent = null;
  let paymentMethod = null;
  let chargeId = null;
  let receiptUrl = null;

  if (paymentIntentId) {
    paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (paymentIntent.payment_method) {
      const methodId = getStripeId(paymentIntent.payment_method);
      const method = await stripe.paymentMethods.retrieve(methodId);
      paymentMethod = method.type;
    }

    chargeId = getStripeId(paymentIntent.latest_charge);

    if (chargeId) {
      const charge = await stripe.charges.retrieve(chargeId);
      receiptUrl = charge.receipt_url || null;
    }
  }

  const failureReason =
    paymentIntent?.last_payment_error?.message ||
    invoice.last_finalization_error?.message ||
    "The subscription payment could not be completed.";

  const transaction = await db.sequelize.transaction();

  let emailData = null;
  let shouldSendEmail = false;

  try {
    let attempt = null;

    if (attemptId) {
      attempt = await DonationCheckoutAttempt.findByPk(attemptId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!attempt) {
      attempt = await DonationCheckoutAttempt.findOne({
        where: { stripe_subscription_id: subscriptionId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!attempt) {
      throw new Error(
        `Checkout attempt not found for subscription ${subscriptionId}`,
      );
    }

    let donation = null;

    if (attempt.donation_id) {
      donation = await Donation.findByPk(attempt.donation_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!donation) {
      donation = await Donation.findOne({
        where: { stripe_subscription_id: subscriptionId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    const isInitialInvoice = invoice.billing_reason === "subscription_create";

    const amount = (invoice.amount_due ?? 0) / 100;
    const currency = (invoice.currency || attempt.currency).toUpperCase();

    if (!donation) {
      shouldSendEmail = attempt.status !== "failed";

      await attempt.update(
        {
          status: "failed",
          stripe_customer_id: getStripeId(subscription.customer),
          stripe_subscription_id: subscriptionId,
          failure_reason: failureReason,
        },
        { transaction },
      );

      emailData = {
        toEmail: attempt.email,
        donorName: attempt.donor_name,
        amount,
        currency,
        paymentMethod,
        failureReason,
        attemptDate: formatStripeDate(invoice.created),
      };
    } else {
      let failedPayment = await DonationPayment.findOne({
        where: { stripe_invoice_id: invoice.id },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      // Never overwrite a payment that has already been confirmed paid.
      if (failedPayment?.payment_status === "paid") {
        await transaction.commit();
        return;
      }

      if (!failedPayment && isInitialInvoice) {
        // Reuse an existing initial-payment row if one exists.
        failedPayment = await DonationPayment.findOne({
          where: {
            donation_id: donation.id,
            payment_type: "initial",
          },
          order: [["created_at", "ASC"]],
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
      }

      const paymentData = {
        member_id: donation.member_id,
        amount,
        currency,
        payment_status: "failed",
        payment_method: paymentMethod,
        stripe_invoice_id: invoice.id,
        stripe_payment_intent_id: paymentIntentId,
        stripe_charge_id: chargeId,
        receipt_url: receiptUrl,
        failure_reason: failureReason,
      };

      if (failedPayment) {
        // Avoid sending another failure email for an already failed row.
        shouldSendEmail = failedPayment.payment_status !== "failed";

        await failedPayment.update(paymentData, { transaction });
      } else {
        failedPayment = await DonationPayment.create(
          {
            donation_id: donation.id,
            member_id: donation.member_id,
            payment_reference: generateReference("PAY"),
            payment_type: isInitialInvoice ? "initial" : "recurring",
            ...paymentData,
          },
          { transaction },
        );

        shouldSendEmail = true;
      }

      emailData = {
        toEmail: donation.email,
        donorName: donation.donor_name,
        amount: failedPayment.amount,
        currency: failedPayment.currency,
        paymentMethod: failedPayment.payment_method,
        failureReason: failedPayment.failure_reason,
        attemptDate: formatStripeDate(invoice.created),
      };
    }

    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }

  // Send email only after the database transaction succeeds.
  if (shouldSendEmail && emailData) {
    await sendEmailSafely(sendPaymentFailedEmail, emailData, "payment failed");
  }
};

const handleSubscriptionUpdated = async (subscription) => {
  const subscriptionId = subscription.id;

  if (!subscriptionId) {
    return;
  }

  const attemptId = subscription.metadata?.checkout_attempt_id;
  const customerId = getStripeId(subscription.customer);

  const subscriptionStatus =
    subscription.status === "canceled" ? "cancelled" : subscription.status;

  const transaction = await db.sequelize.transaction();

  try {
    let attempt = null;

    if (attemptId) {
      attempt = await DonationCheckoutAttempt.findByPk(attemptId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!attempt) {
      attempt = await DonationCheckoutAttempt.findOne({
        where: { stripe_subscription_id: subscriptionId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    let donation = null;

    if (attempt?.donation_id) {
      donation = await Donation.findByPk(attempt.donation_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!donation) {
      donation = await Donation.findOne({
        where: { stripe_subscription_id: subscriptionId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!attempt && !donation) {
      await transaction.commit();

      console.warn(
        `No Thaalam donation found for subscription ${subscriptionId}`,
      );

      return;
    }

    if (attempt) {
      await attempt.update(
        {
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
        },
        { transaction },
      );
    }

    if (donation) {
      await donation.update(
        {
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
          subscription_status: subscriptionStatus,
          current_period_end: getSubscriptionPeriodEnd(subscription)
            ? new Date(getSubscriptionPeriodEnd(subscription) * 1000)
            : donation.current_period_end,
        },
        { transaction },
      );

      if (subscriptionStatus === "active" && !subscription.cancel_at_period_end) {
        await scheduleDonationSubscriptionReminders({
          donation,
          subscriptionId,
          billingPeriodEnd: getSubscriptionPeriodEnd(subscription),
          transaction,
        });
      } else {
        await cancelDonationSubscriptionReminders(donation.id, transaction);
      }
    }

    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const handleSubscriptionDeleted = async (subscription) => {
  const subscriptionId = subscription.id;

  if (!subscriptionId) {
    return;
  }

  const attemptId = subscription.metadata?.checkout_attempt_id;
  const customerId = getStripeId(subscription.customer);

  const transaction = await db.sequelize.transaction();

  let emailData = null;
  let shouldSendEmail = false;

  try {
    let attempt = null;

    if (attemptId) {
      attempt = await DonationCheckoutAttempt.findByPk(attemptId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!attempt) {
      attempt = await DonationCheckoutAttempt.findOne({
        where: { stripe_subscription_id: subscriptionId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    let donation = null;

    if (attempt?.donation_id) {
      donation = await Donation.findByPk(attempt.donation_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!donation) {
      donation = await Donation.findOne({
        where: { stripe_subscription_id: subscriptionId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!donation) {
      await transaction.commit();

      console.warn(
        `No donation found for deleted subscription ${subscriptionId}`,
      );

      return;
    }

    const wasAlreadyCancelled = donation.subscription_status === "cancelled";

    await donation.update(
      {
        stripe_customer_id: customerId,
        stripe_subscription_id: subscriptionId,
        subscription_status: "cancelled",
      },
      { transaction },
    );
    await cancelDonationSubscriptionReminders(donation.id, transaction);

    if (attempt) {
      await attempt.update(
        {
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
        },
        { transaction },
      );
    }

    if (!wasAlreadyCancelled) {
      const cancellationTimestamp =
        subscription.ended_at ||
        subscription.canceled_at ||
        Math.floor(Date.now() / 1000);

      emailData = {
        toEmail: donation.email,
        donorName: donation.donor_name,
        subscriptionId,
        monthlyAmount: donation.amount,
        currency: donation.currency,
        cancelledDate: formatStripeDate(cancellationTimestamp),
      };

      shouldSendEmail = true;
    }

    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }

  if (shouldSendEmail && emailData) {
    await sendEmailSafely(
      sendSubscriptionCancelledEmail,
      emailData,
      "subscription cancelled",
    );
  }
};

const handleChargeRefunded = async (charge) => {
  const chargeId = charge.id;
  const paymentIntentId = getStripeId(charge.payment_intent);

  if (!chargeId) {
    return;
  }

  const transaction = await db.sequelize.transaction();

  let emailData = null;
  let shouldSendEmail = false;

  try {
    let payment = await DonationPayment.findOne({
      where: { stripe_charge_id: chargeId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!payment && paymentIntentId) {
      payment = await DonationPayment.findOne({
        where: { stripe_payment_intent_id: paymentIntentId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!payment) {
      await transaction.commit();
      return;
    }

    const donation = await Donation.findByPk(payment.donation_id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!donation) {
      throw new Error(`Donation not found for refunded payment ${payment.id}`);
    }

    const originalAmountMinor = charge.amount;
    const refundedAmountMinor = charge.amount_refunded ?? 0;

    const isFullyRefunded = refundedAmountMinor >= originalAmountMinor;

    if (!isFullyRefunded) {
      await transaction.commit();
      return;
    }

    if (payment.payment_status === "refunded") {
      await transaction.commit();
      return;
    }

    await payment.update(
      {
        payment_status: "refunded",
        stripe_charge_id: chargeId,
        stripe_payment_intent_id:
          paymentIntentId || payment.stripe_payment_intent_id,
      },
      { transaction },
    );

    const latestRefund = charge.refunds?.data?.[0];

    emailData = {
      toEmail: donation.email,
      donorName: donation.donor_name,
      referenceNumber: donation.reference_number,
      amount: refundedAmountMinor / 100,
      currency: (charge.currency || payment.currency).toUpperCase(),
      refundDate: formatStripeDate(latestRefund?.created || charge.created),
    };

    shouldSendEmail = true;

    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }

  if (shouldSendEmail && emailData) {
    await sendEmailSafely(
      sendRefundCompletedEmail,
      emailData,
      "refund completed",
    );
  }
};

exports.webhookHandler = async (req, res) => {
  const signature = req.headers["stripe-signature"];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!endpointSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not configured.");

    return res.status(500).json({
      success: false,
      message: "Webhook is not configured.",
    });
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, signature, endpointSecret);
  } catch (error) {
    console.error("Stripe webhook signature error:", error.message);

    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;

        if (session.mode === "payment") {
          await confirmOneTimeDonation(session);
        } else if (session.mode === "subscription") {
          const transaction = await db.sequelize.transaction();

          try {
            const attempt = await findAttemptForSession(session, transaction);

            if (!attempt) {
              throw new Error(
                `Checkout attempt not found for session ${session.id}`,
              );
            }

            await attempt.update(
              {
                stripe_session_id: session.id,
                stripe_customer_id: getStripeId(session.customer),
                stripe_subscription_id: getStripeId(session.subscription),
              },
              { transaction },
            );

            await transaction.commit();
          } catch (error) {
            await transaction.rollback();
            throw error;
          }
        }

        break;
      }

      case "checkout.session.async_payment_succeeded": {
        await confirmOneTimeDonation(event.data.object);
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object;
        const transaction = await db.sequelize.transaction();

        try {
          const attempt = await findAttemptForSession(session, transaction);

          if (attempt && !attempt.donation_id) {
            await attempt.update(
              {
                status: "expired",
                expires_at: session.expires_at
                  ? new Date(session.expires_at * 1000)
                  : attempt.expires_at,
              },
              { transaction },
            );
          }

          await transaction.commit();
        } catch (error) {
          await transaction.rollback();
          throw error;
        }

        break;
      }

      case "invoice.paid": {
        await handlePaidInvoice(event.data.object);
        break;
      }

      case "invoice.payment_failed": {
        await handleFailedInvoice(event.data.object);
        break;
      }

      case "customer.subscription.updated": {
        await handleSubscriptionUpdated(event.data.object);
        break;
      }

      case "customer.subscription.deleted": {
        await handleSubscriptionDeleted(event.data.object);
        break;
      }

      case "charge.refunded": {
        await handleChargeRefunded(event.data.object);
        break;
      }

      default:
        console.log(`Unhandled Stripe event: ${event.type}`);
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Stripe webhook processing error:", error);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });
  }
};
