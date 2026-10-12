"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("donation_payments", {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      donation_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "donations",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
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
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: "CHF",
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

      stripe_session_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_payment_intent_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_invoice_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_charge_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      receipt_url: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      paid_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      payment_type: {
        type: Sequelize.ENUM("initial", "recurring"),
        allowNull: false,
        defaultValue: "initial",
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

    // Indexes
    await queryInterface.addIndex("donation_payments", ["donation_id"]);
    await queryInterface.addIndex("donation_payments", ["payment_status"]);
    await queryInterface.addIndex("donation_payments", ["stripe_session_id"]);
    await queryInterface.addIndex("donation_payments", [
      "stripe_payment_intent_id",
    ]);
    await queryInterface.addIndex("donation_payments", ["stripe_invoice_id"]);
    await queryInterface.addIndex("donation_payments", ["stripe_charge_id"]);
    await queryInterface.addIndex("donation_payments", ["payment_reference"]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("donation_payments");
  },
};
