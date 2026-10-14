"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("donation_checkout_attempts", {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },

      reference_number: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
      },

      donor_name: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      email: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      phone: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      country: {
        type: Sequelize.STRING,
        allowNull: true,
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

      frequency: {
        type: Sequelize.ENUM("one_time", "monthly"),
        allowNull: false,
        defaultValue: "one_time",
      },

      is_anonymous: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      message: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      source: {
        type: Sequelize.ENUM("web", "mobile", "admin"),
        allowNull: false,
        defaultValue: "web",
      },

      status: {
        type: Sequelize.ENUM("pending", "completed", "expired", "failed"),
        allowNull: false,
        defaultValue: "pending",
      },

      stripe_session_id: {
        type: Sequelize.STRING,
        allowNull: true,
        unique: true,
      },

      stripe_customer_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      stripe_subscription_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      donation_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: "donations",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },

      expires_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      completed_at: {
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
      },

      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },

      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("donation_checkout_attempts");
  },
};
