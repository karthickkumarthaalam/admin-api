"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.removeIndex(
      "sponsor_packages",
      "idx_sponsor_packages_slug",
    );
    await queryInterface.renameColumn("sponsor_packages", "name", "title");
    await queryInterface.renameColumn(
      "sponsor_packages",
      "monthly_price",
      "price",
    );
    await queryInterface.addColumn("sponsor_packages", "subtitle", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("sponsor_packages", "features", {
      type: Sequelize.TEXT,
      allowNull: true,
    });
    await queryInterface.sequelize.query(
      "UPDATE sponsor_packages SET features = '[]' WHERE features IS NULL",
    );
    await queryInterface.removeColumn("sponsor_packages", "slug");
    await queryInterface.removeColumn("sponsor_packages", "yearly_price");

  },

  async down(queryInterface, Sequelize) {
    await queryInterface.addColumn("sponsor_packages", "slug", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.sequelize.query(
      "UPDATE sponsor_packages SET slug = CONCAT('legacy-', id)",
    );
    await queryInterface.changeColumn("sponsor_packages", "slug", {
      type: Sequelize.STRING,
      allowNull: false,
    });
    await queryInterface.addIndex("sponsor_packages", ["slug"], {
      name: "idx_sponsor_packages_slug",
      unique: true,
    });
    await queryInterface.addColumn("sponsor_packages", "yearly_price", {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    });
    await queryInterface.sequelize.query(
      "UPDATE sponsor_packages SET yearly_price = price",
    );
    await queryInterface.removeColumn("sponsor_packages", "features");
    await queryInterface.removeColumn("sponsor_packages", "subtitle");
    await queryInterface.renameColumn("sponsor_packages", "price", "monthly_price");
    await queryInterface.renameColumn("sponsor_packages", "title", "name");
  },
};
