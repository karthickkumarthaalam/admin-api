"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("sponsor_packages", "discounted_amount", {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    });

    await queryInterface.sequelize.query(
      "UPDATE sponsor_packages SET discounted_amount = price",
    );
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("sponsor_packages", "discounted_amount");
  },
};
