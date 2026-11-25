"use strict";

const { v4: uuidv4 } = require("uuid");

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("sponsorships", "reference_code", {
      type: Sequelize.UUID,
      allowNull: true,
    });

    const sponsorships = await queryInterface.sequelize.query(
      "SELECT id FROM sponsorships WHERE reference_code IS NULL",
      { type: Sequelize.QueryTypes.SELECT },
    );

    for (const sponsorship of sponsorships) {
      await queryInterface.bulkUpdate(
        "sponsorships",
        { reference_code: uuidv4() },
        { id: sponsorship.id },
      );
    }

    await queryInterface.changeColumn("sponsorships", "reference_code", {
      type: Sequelize.UUID,
      allowNull: false,
    });
    await queryInterface.addIndex("sponsorships", ["reference_code"], {
      name: "uq_sponsorships_reference_code",
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      "sponsorships",
      "uq_sponsorships_reference_code",
    );
    await queryInterface.removeColumn("sponsorships", "reference_code");
  },
};
