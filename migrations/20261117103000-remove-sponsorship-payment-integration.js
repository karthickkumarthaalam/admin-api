"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.renameTable(
      "sponsorship_payments",
      "legacy_sponsorship_payments",
    );

    await queryInterface.removeIndex(
      "sponsorships",
      "idx_sponsorships_payment_status",
    );
    await queryInterface.removeIndex(
      "sponsorships",
      "idx_sponsorships_stripe_customer",
    );
    await queryInterface.removeIndex(
      "sponsorships",
      "idx_sponsorships_stripe_subscription",
    );

    await queryInterface.changeColumn("sponsorships", "sponsor_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: "sponsors",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    });
    await queryInterface.addColumn("sponsorships", "member_id", {
      type: Sequelize.STRING(6),
      allowNull: true,
      references: {
        model: "Members",
        key: "member_id",
      },
      onUpdate: "CASCADE",
      onDelete: "SET NULL",
    });
    await queryInterface.addIndex("sponsorships", ["member_id"], {
      name: "idx_sponsorships_member",
    });

    await queryInterface.sequelize.query(
      "UPDATE sponsorships SET status = 'draft' WHERE status = 'pending_payment'",
    );
    await queryInterface.sequelize.query(
      "UPDATE sponsorships SET status = 'active' WHERE status = 'past_due'",
    );
    await queryInterface.changeColumn("sponsorships", "status", {
      type: Sequelize.ENUM("draft", "active", "paused", "expired", "cancelled"),
      allowNull: false,
      defaultValue: "draft",
    });

    for (const column of [
      "billing_interval",
      "payment_status",
      "payment_method",
      "stripe_customer_id",
      "stripe_subscription_id",
      "stripe_price_id",
      "stripe_checkout_session_id",
      "current_period_start",
      "current_period_end",
      "cancel_at_period_end",
    ]) {
      await queryInterface.removeColumn("sponsorships", column);
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.addColumn("sponsorships", "billing_interval", {
      type: Sequelize.ENUM("monthly", "yearly"),
      allowNull: true,
    });
    await queryInterface.addColumn("sponsorships", "payment_status", {
      type: Sequelize.ENUM("pending", "paid", "failed", "refunded", "waived"),
      allowNull: true,
    });
    await queryInterface.addColumn("sponsorships", "payment_method", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("sponsorships", "stripe_customer_id", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("sponsorships", "stripe_subscription_id", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("sponsorships", "stripe_price_id", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("sponsorships", "stripe_checkout_session_id", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("sponsorships", "current_period_start", {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn("sponsorships", "current_period_end", {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn("sponsorships", "cancel_at_period_end", {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });

    await queryInterface.changeColumn("sponsorships", "status", {
      type: Sequelize.ENUM(
        "draft",
        "pending_payment",
        "active",
        "past_due",
        "paused",
        "expired",
        "cancelled",
      ),
      allowNull: false,
      defaultValue: "draft",
    });

    await queryInterface.removeIndex("sponsorships", "idx_sponsorships_member");
    await queryInterface.removeColumn("sponsorships", "member_id");
    await queryInterface.addIndex("sponsorships", ["payment_status"], {
      name: "idx_sponsorships_payment_status",
    });
    await queryInterface.addIndex("sponsorships", ["stripe_customer_id"], {
      name: "idx_sponsorships_stripe_customer",
    });
    await queryInterface.addIndex(
      "sponsorships",
      ["stripe_subscription_id"],
      {
        name: "idx_sponsorships_stripe_subscription",
        unique: true,
      },
    );

    await queryInterface.renameTable(
      "legacy_sponsorship_payments",
      "sponsorship_payments",
    );
  },
};
