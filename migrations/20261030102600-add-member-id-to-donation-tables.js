"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    const memberIdColumn = {
      type: Sequelize.STRING(6),
      allowNull: true,
    };

    const manualColumn = {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    };

    await queryInterface.addColumn("donations", "member_id", memberIdColumn);
    await queryInterface.addColumn(
      "donation_payments",
      "member_id",
      memberIdColumn,
    );
    await queryInterface.addColumn(
      "donation_checkout_attempts",
      "member_id",
      memberIdColumn,
    );

    await queryInterface.addColumn("donations", "is_manual", manualColumn);
    await queryInterface.addColumn(
      "donation_payments",
      "is_manual",
      manualColumn,
    );

    await queryInterface.addIndex("donations", ["member_id"], {
      name: "donations_member_id_index",
    });

    await queryInterface.addIndex("donation_payments", ["member_id"], {
      name: "donation_payments_member_id_index",
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      "donation_payments",
      "donation_payments_member_id_index",
    );

    await queryInterface.removeIndex("donations", "donations_member_id_index");

    await queryInterface.removeColumn("donation_payments", "is_manual");
    await queryInterface.removeColumn("donations", "is_manual");

    await queryInterface.removeColumn(
      "donation_checkout_attempts",
      "member_id",
    );

    await queryInterface.removeColumn("donation_payments", "member_id");
    await queryInterface.removeColumn("donations", "member_id");
  },
};
