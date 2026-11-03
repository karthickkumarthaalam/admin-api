const { Op } = require("sequelize");
const { DonationSubscriptionReminder } = require("../models");

const REMINDER_LEAD_DAYS = [3];

const cancelDonationSubscriptionReminders = async (donationId, transaction) => {
  await DonationSubscriptionReminder.update(
    { status: "cancelled" },
    {
      where: {
        donation_id: donationId,
        status: { [Op.in]: ["pending", "processing"] },
      },
      transaction,
    },
  );
};

const scheduleDonationSubscriptionReminders = async ({
  donation,
  subscriptionId,
  billingPeriodEnd,
  transaction,
}) => {
  if (!billingPeriodEnd) {
    return;
  }

  const periodEnd =
    typeof billingPeriodEnd === "number"
      ? new Date(billingPeriodEnd * 1000)
      : new Date(billingPeriodEnd);

  if (
    !donation ||
    donation.is_manual ||
    donation.frequency !== "monthly" ||
    !subscriptionId ||
    !Number.isFinite(periodEnd.getTime())
  ) {
    return;
  }

  await DonationSubscriptionReminder.update(
    { status: "cancelled" },
    {
      where: {
        donation_id: donation.id,
        status: { [Op.in]: ["pending", "processing"] },
        billing_period_end: { [Op.ne]: periodEnd },
      },
      transaction,
    },
  );

  for (const daysBefore of REMINDER_LEAD_DAYS) {
    const sendAt = new Date(
      periodEnd.getTime() - daysBefore * 24 * 60 * 60 * 1000,
    );

    const [reminder, created] = await DonationSubscriptionReminder.findOrCreate(
      {
        where: {
          donation_id: donation.id,
          billing_period_end: periodEnd,
          days_before: daysBefore,
        },
        defaults: {
          stripe_subscription_id: subscriptionId,
          send_at: sendAt,
          status: "pending",
        },
        transaction,
      },
    );

    if (!created && reminder.status === "cancelled") {
      await reminder.update(
        {
          stripe_subscription_id: subscriptionId,
          send_at: sendAt,
          status: "pending",
          sent_at: null,
          last_error: null,
        },
        { transaction },
      );
    }
  }
};

module.exports = {
  cancelDonationSubscriptionReminders,
  scheduleDonationSubscriptionReminders,
};
