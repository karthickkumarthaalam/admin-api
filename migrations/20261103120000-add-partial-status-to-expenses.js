"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn("expenses", "status", {
      type: Sequelize.ENUM("pending", "partial", "completed"),
      allowNull: false,
      defaultValue: "pending",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkUpdate(
      "expenses",
      { status: "pending" },
      { status: "partial" },
    );

    await queryInterface.changeColumn("expenses", "status", {
      type: Sequelize.ENUM("pending", "completed"),
      allowNull: false,
      defaultValue: "pending",
    });
  },
};
