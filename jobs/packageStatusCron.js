const cron = require("node-cron");
const { Op } = require("sequelize");
const moment = require("moment");
const { Membership, Members } = require("../models");
const {
  sendExpiryEmail,
  sendPreExpiryEmail,
  sendGracePeriodEmail,
} = require("../utils/sendEmail");

module.exports = () => {
  cron.schedule("0 0 * * *", async () => {
    console.log("Running Package expiry check...");

    // Use start/end of day to handle timezone correctly
    const todayStart = moment().startOf("day").toDate();
    const todayEnd = moment().endOf("day").toDate();
    const preExpiryDateStart = moment().add(2, "days").startOf("day").toDate();
    const preExpiryDateEnd = moment().add(2, "days").endOf("day").toDate();
    const graceExpiryLimit = moment().subtract(3, "days").endOf("day").toDate();

    // Packages expiring today
    const expiringToday = await Membership.findAll({
      where: {
        end_date: { [Op.between]: [todayStart, todayEnd] },
        status: "active",
      },
      include: [{ model: Members, as: "member" }],
    });

    for (const pkg of expiringToday) {
      const member = pkg.member;
      if (!member) continue;

      try {
        await pkg.update({ status: "grace_period" });
        await sendGracePeriodEmail(member.email, member.name, pkg.end_date);
        console.log(`Package moved to grace period for ${member.name}`);
      } catch (updateErr) {
        console.error(
          `Failed to update status for ${member.name}:`,
          updateErr.message,
        );
      }
    }
    // Packages that expired after grace period
    const graceExpired = await Membership.findAll({
      where: {
        end_date: { [Op.lte]: graceExpiryLimit },
        status: "grace_period",
      },
      include: [{ model: Members, as: "member" }],
    });

    for (const pkg of graceExpired) {
      const member = pkg.member;
      if (!member) continue;

      try {
        await sendExpiryEmail(member.email, member.name, pkg.end_date);
        await pkg.update({ status: "expired" });
        console.log(`Package expired after grace for ${member.name}`);
      } catch (err) {
        console.error(`Failed to expire package ${pkg.id}:`, err.message);
      }
    }
    // Packages expiring soon (pre-expiry email)
    const expiringSoon = await Membership.findAll({
      where: {
        end_date: { [Op.between]: [preExpiryDateStart, preExpiryDateEnd] },
        status: "active",
      },
      include: [
        { model: Members, as: "member", attributes: ["id", "name", "email"] },
      ],
    });
    for (const pkg of expiringSoon) {
      const member = pkg.member;
      if (!member) continue;

      try {
        await sendPreExpiryEmail(member.email, member.name, pkg.end_date);
        console.log(`Pre-expiry email sent for package ID ${pkg.id}`);
      } catch (err) {
        console.error(
          `Failed to send pre-expiry email for ${pkg.id}:`,
          err.message,
        );
      }
    }

    console.log("Package expiry check completed.");
  });
};
