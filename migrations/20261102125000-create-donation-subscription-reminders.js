"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("donations", "current_period_end", {
      type: Sequelize.DATE,
      allowNull: true,
    });

    await queryInterface.createTable("donation_subscription_reminders", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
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
      stripe_subscription_id: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      billing_period_end: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      days_before: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      send_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM("pending", "processing", "sent", "cancelled"),
        allowNull: false,
        defaultValue: "pending",
      },
      attempts: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      sent_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      last_error: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });

    await queryInterface.addIndex(
      "donation_subscription_reminders",
      ["donation_id", "billing_period_end", "days_before"],
      {
        unique: true,
        name: "donation_subscription_reminder_period_lead_unique",
      },
    );
    await queryInterface.addIndex(
      "donation_subscription_reminders",
      ["status", "send_at"],
      { name: "donation_subscription_reminder_due_idx" },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("donation_subscription_reminders");
    await queryInterface.removeColumn("donations", "current_period_end");
  },
};
