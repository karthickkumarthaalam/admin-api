"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.renameTable(
      "sponsor_package_benefits",
      "legacy_sponsor_package_benefits",
    );
    await queryInterface.renameTable(
      "sponsor_benefits",
      "legacy_sponsor_benefits",
    );
  },

  async down(queryInterface) {
    await queryInterface.renameTable(
      "legacy_sponsor_benefits",
      "sponsor_benefits",
    );
    await queryInterface.renameTable(
      "legacy_sponsor_package_benefits",
      "sponsor_package_benefits",
    );
  },
};
