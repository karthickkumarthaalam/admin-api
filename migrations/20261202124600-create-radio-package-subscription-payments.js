"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("radio_package_subscription_payments", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      radio_package_subscription_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "radio_package_subscriptions",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },

      amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },

      payment_method: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      reference: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      paid_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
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
    });

    await queryInterface.addIndex(
      "radio_package_subscription_payments",
      ["radio_package_subscription_id"],
      { name: "idx_radio_package_subscription_payments_subscription" },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("radio_package_subscription_payments");
  },
};
