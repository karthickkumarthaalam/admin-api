"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("radio_package_subscriptions", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      reference_code: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
      },

      radio_subscriber_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "radio_subscribers",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },

      radio_package_duration_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "radio_package_durations",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },

      duration_title: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      selected_features: {
        type: Sequelize.TEXT,
        allowNull: false,
      },

      amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },

      negotiated_amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: true,
      },

      amount_paid: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
      },

      payment_status: {
        type: Sequelize.ENUM("unpaid", "partial", "paid"),
        allowNull: false,
        defaultValue: "unpaid",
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
          "active",
          "paused",
          "expired",
          "cancelled",
        ),
        allowNull: false,
        defaultValue: "draft",
      },

      cancelled_at: {
        type: Sequelize.DATE,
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

    await queryInterface.addIndex(
      "radio_package_subscriptions",
      ["radio_subscriber_id"],
      { name: "idx_radio_package_subscriptions_subscriber" },
    );
    await queryInterface.addIndex(
      "radio_package_subscriptions",
      ["radio_package_duration_id"],
      { name: "idx_radio_package_subscriptions_duration" },
    );
    await queryInterface.addIndex(
      "radio_package_subscriptions",
      ["status"],
      { name: "idx_radio_package_subscriptions_status" },
    );
    await queryInterface.addIndex(
      "radio_package_subscriptions",
      ["payment_status"],
      { name: "idx_radio_package_subscriptions_payment_status" },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("radio_package_subscriptions");
  },
};
