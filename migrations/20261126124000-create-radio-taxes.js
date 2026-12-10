"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("radio_taxes", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      tax_name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      tax_percentage: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: false,
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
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

    await queryInterface.addIndex("radio_taxes", ["is_active"], {
      name: "idx_radio_taxes_is_active",
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("radio_taxes");
  },
};
