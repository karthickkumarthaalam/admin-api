"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("sponsorship_payments", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      sponsorship_id: {
        type: Sequelize.INTEGER,
        allowNull: false,

        references: {
          model: "sponsorships",
          key: "id",
        },

        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },

      payment_reference: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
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

      payment_type: {
        type: Sequelize.ENUM("initial", "recurring"),
        allowNull: false,
        defaultValue: "initial",
      },

      payment_status: {
        type: Sequelize.ENUM(
          "pending",
          "paid",
          "failed",
          "cancelled",
          "refunded",
        ),
        allowNull: false,
        defaultValue: "pending",
      },

      payment_method: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_invoice_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_payment_intent_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_charge_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_checkout_session_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      receipt_url: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      paid_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      failure_reason: {
        type: Sequelize.TEXT,
        allowNull: true,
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

    await queryInterface.addIndex("sponsorship_payments", ["sponsorship_id"], {
      name: "idx_sponsorship_payments_sponsorship",
    });

    await queryInterface.addIndex("sponsorship_payments", ["payment_status"], {
      name: "idx_sponsorship_payments_status",
    });

    await queryInterface.addIndex("sponsorship_payments", ["payment_type"], {
      name: "idx_sponsorship_payments_type",
    });

    await queryInterface.addIndex(
      "sponsorship_payments",
      ["stripe_invoice_id"],
      {
        name: "idx_sponsorship_payments_invoice",
      },
    );

    await queryInterface.addIndex(
      "sponsorship_payments",
      ["stripe_payment_intent_id"],
      {
        name: "idx_sponsorship_payments_payment_intent",
      },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("sponsorship_payments");
  },
};
