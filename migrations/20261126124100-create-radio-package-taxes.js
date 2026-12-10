"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("radio_package_taxes", {
      radio_package_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
          model: "radio_packages",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      radio_tax_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
          model: "radio_taxes",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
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
      "radio_package_taxes",
      ["radio_tax_id"],
      { name: "idx_radio_package_taxes_radio_tax" },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("radio_package_taxes");
  },
};
