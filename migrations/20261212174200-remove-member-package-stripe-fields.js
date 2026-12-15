"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.removeColumn("Members", "stripe_customer_id");
    await queryInterface.removeColumn("Members", "payment_method_id");
    await queryInterface.removeColumn("Members", "auto_renew");
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.addColumn("Members", "stripe_customer_id", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("Members", "payment_method_id", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("Members", "auto_renew", {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
  },
};
