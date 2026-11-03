const cron = require("node-cron");
const { Op } = require("sequelize");
const db = require("../models");
const stripe = require("../utils/stripe");
const { Donation, DonationSubscriptionReminder } = require("../models");
const {
  cancelDonationSubscriptionReminders,
  scheduleDonationSubscriptionReminders,
} = require("../services/donationSubscriptionReminderService");
const { sendDonationSubscriptionReminderEmail } = require("../utils/sendEmail");

const BATCH_SIZE = 100;
const PROCESSING_TIMEOUT_MINUTES = 30;
const CRON_SCHEDULE = "0 */6 * * *";
let isReminderJobRunning = false;

const getSubscriptionPeriodEnd = (subscription) =>
  subscription.current_period_end ||
  subscription.items?.data?.[0]?.current_period_end ||
  null;

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

const backfillCurrentBillingPeriods = async () => {
  const donations = await Donation.findAll({
    where: {
      frequency: "monthly",
      is_manual: false,
      subscription_status: "active",
      current_period_end: null,
      stripe_subscription_id: { [Op.ne]: null },
    },
    limit: BATCH_SIZE,
  });

  for (const candidate of donations) {
    let transaction;

    try {
      const subscription = await stripe.subscriptions.retrieve(
        candidate.stripe_subscription_id,
      );

      const periodEnd = getSubscriptionPeriodEnd(subscription);

      if (!periodEnd) {
        console.error(
          `Stripe subscription ${candidate.stripe_subscription_id} has no current period end.`,
        );
        continue;
      }

      transaction = await db.sequelize.transaction();
      const donation = await Donation.findByPk(candidate.id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!donation || donation.current_period_end) {
        await transaction.commit();
        continue;
      }

      await donation.update(
        {
          current_period_end: new Date(periodEnd * 1000),
        },
        { transaction },
      );

      if (
        subscription.status === "active" &&
        !subscription.cancel_at_period_end
      ) {
        await scheduleDonationSubscriptionReminders({
          donation,
          subscriptionId: subscription.id,
          billingPeriodEnd: periodEnd,
          transaction,
        });
      } else {
        await cancelDonationSubscriptionReminders(donation.id, transaction);
      }

      await transaction.commit();
    } catch (error) {
      if (transaction) {
        await transaction.rollback();
      }
      console.error(
        `Failed to backfill donation subscription ${candidate.stripe_subscription_id}:`,
        error,
      );
    }
  }
};

const processDueReminders = async () => {
  const now = new Date();
  const staleProcessingBefore = new Date(
    now.getTime() - PROCESSING_TIMEOUT_MINUTES * 60 * 1000,
  );

  const reminders = await DonationSubscriptionReminder.findAll({
    where: {
      send_at: { [Op.lte]: now },
      [Op.or]: [
        { status: "pending" },
        {
          status: "processing",
          updatedAt: { [Op.lte]: staleProcessingBefore },
        },
      ],
    },
    include: [
      {
        model: Donation,
        as: "donation",
        required: true,
        where: {
          frequency: "monthly",
          is_manual: false,
          subscription_status: "active",
        },
      },
    ],
    order: [["send_at", "ASC"]],
    limit: BATCH_SIZE,
  });

  for (const reminder of reminders) {
    const claimConditions = {
      id: reminder.id,
      status: reminder.status,
    };

    if (reminder.status === "processing") {
      claimConditions.updatedAt = { [Op.lte]: staleProcessingBefore };
    }

    const [claimed] = await DonationSubscriptionReminder.update(
      {
        status: "processing",
        attempts: reminder.attempts + 1,
      },
      { where: claimConditions },
    );

    if (!claimed) {
      continue;
    }

    try {
      const donation = await Donation.findByPk(reminder.donation_id);

      if (
        !donation ||
        donation.is_manual ||
        donation.frequency !== "monthly" ||
        donation.subscription_status !== "active" ||
        donation.stripe_subscription_id !== reminder.stripe_subscription_id
      ) {
        await reminder.update({ status: "cancelled" });
        continue;
      }

      await sendDonationSubscriptionReminderEmail({
        toEmail: donation.email,
        donorName: donation.donor_name,
        amount: donation.amount,
        currency: donation.currency,
        billingDate: formatDate(reminder.billing_period_end),
        daysBefore: reminder.days_before,
      });

      await reminder.update({
        status: "sent",
        sent_at: new Date(),
        last_error: null,
      });
    } catch (error) {
      await reminder.update({
        status: "pending",
        last_error: String(error.message || error).slice(0, 4000),
      });
      console.error(
        `Failed to send donation renewal reminder ${reminder.id}:`,
        error,
      );
    }
  }
};

const runReminderJob = async () => {
  if (isReminderJobRunning) {
    console.log(
      "[Donation Reminder] Previous job is still running. Skipping this execution.",
    );
    return;
  }

  isReminderJobRunning = true;

  try {
    await backfillCurrentBillingPeriods();
    await processDueReminders();
  } catch (error) {
    console.error("[Donation Reminder] Job failed:", error);
  } finally {
    isReminderJobRunning = false;
  }
};

module.exports = () => {
  void runReminderJob();

  cron.schedule(CRON_SCHEDULE, () => {
    void runReminderJob();
  });
};
