"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("radio_rate_card_slots", {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },

      radio_rate_card_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "radio_rate_cards",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },

      start_time: {
        type: Sequelize.TIME,
        allowNull: false,
      },

      end_time: {
        type: Sequelize.TIME,
        allowNull: false,
      },

      weekday_price: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },

      saturday_price: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },

      sunday_price: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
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

    await queryInterface.addConstraint("radio_rate_card_slots", {
      fields: ["radio_rate_card_id", "start_time"],
      type: "unique",
      name: "unique_radio_rate_card_slot",
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("radio_rate_card_slots");
  },
};
