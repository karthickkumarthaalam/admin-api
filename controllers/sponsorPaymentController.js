const db = require("../models");

const { Sponsorship, SponsorshipPayment } = db;

exports.createSponsorshipPayment = async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const { id } = req.params;

    const { payment_method, payment_date } = req.body;

    if (!payment_method) {
      await transaction.rollback();

      return res.status(400).json({
        message: "Payment method is required",
      });
    }

    const sponsorship = await Sponsorship.findByPk(id, {
      transaction,
    });

    if (!sponsorship) {
      await transaction.rollback();

      return res.status(404).json({
        message: "Sponsorship not found",
      });
    }

    if (sponsorship.status !== "active") {
      await transaction.rollback();

      return res.status(400).json({
        message: "Sponsorship is not active",
      });
    }

    const payment = await SponsorshipPayment.create(
      {
        sponsorship_id: sponsorship.id,

        payment_reference: `SP-${Date.now()}-${sponsorship.id}`,

        amount: sponsorship.amount,

        currency: sponsorship.currency,

        payment_type: "recurring",

        payment_status: "paid",

        payment_method,

        paid_at: payment_date || new Date(),
      },
      {
        transaction,
      },
    );

    const currentPeriodStart =
      sponsorship.current_period_end || sponsorship.start_date || new Date();

    const nextPeriodStart = new Date(currentPeriodStart);

    const nextPeriodEnd = new Date(currentPeriodStart);

    if (sponsorship.billing_interval === "monthly") {
      nextPeriodEnd.setMonth(nextPeriodEnd.getMonth() + 1);
    } else {
      nextPeriodEnd.setFullYear(nextPeriodEnd.getFullYear() + 1);
    }

    sponsorship.current_period_start = nextPeriodStart;
    sponsorship.current_period_end = nextPeriodEnd;

    sponsorship.status = "active";
    sponsorship.payment_status = "paid";

    await sponsorship.save({
      transaction,
    });

    await transaction.commit();

    return res.status(201).json({
      message: "Sponsorship payment recorded successfully",
      data: payment,
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    return res.status(500).json({
      message: "Error recording sponsorship payment",
      error: error.message,
    });
  }
};
