"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("donations", {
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

      subscription_status: {
        type: Sequelize.ENUM(
          "active",
          "cancelled",
          "past_due",
          "unpaid",
          "incomplete",
        ),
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

      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },

      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },

      deleted_at: {
        allowNull: true,
        type: Sequelize.DATE,
      },
    });

    await queryInterface.addIndex("donations", ["reference_number"], {
      unique: true,
      name: "donations_reference_number_unique",
    });

    await queryInterface.addIndex("donations", ["email"], {
      name: "donations_email_index",
    });

    await queryInterface.addIndex("donations", ["frequency"], {
      name: "donations_frequency_index",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("donations");
  },
};
