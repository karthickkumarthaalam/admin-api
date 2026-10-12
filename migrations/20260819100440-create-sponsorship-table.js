"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("sponsorships", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      sponsor_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "sponsors",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },

      sponsor_package_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "sponsor_packages",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },

      billing_interval: {
        type: Sequelize.ENUM("monthly", "yearly"),
        allowNull: false,
      },

      amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },

      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
        defaultValue: "CHF",
      },

      start_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },

      end_date: {
        type: Sequelize.DATEONLY,
        allowNull: true,
      },

      status: {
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
      },

      payment_status: {
        type: Sequelize.ENUM("pending", "paid", "failed", "refunded", "waived"),
        allowNull: false,
        defaultValue: "pending",
      },

      payment_method: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_customer_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_subscription_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_price_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_checkout_session_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      current_period_start: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      current_period_end: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      cancelled_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      cancel_at_period_end: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },

      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },

      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex("sponsorships", ["sponsor_id"], {
      name: "idx_sponsorships_sponsor",
    });

    await queryInterface.addIndex("sponsorships", ["sponsor_package_id"], {
      name: "idx_sponsorships_package",
    });

    await queryInterface.addIndex("sponsorships", ["status"], {
      name: "idx_sponsorships_status",
    });

    await queryInterface.addIndex("sponsorships", ["payment_status"], {
      name: "idx_sponsorships_payment_status",
    });

    await queryInterface.addIndex("sponsorships", ["stripe_customer_id"], {
      name: "idx_sponsorships_stripe_customer",
    });

    await queryInterface.addIndex("sponsorships", ["stripe_subscription_id"], {
      name: "idx_sponsorships_stripe_subscription",
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("sponsorships");
  },
};
