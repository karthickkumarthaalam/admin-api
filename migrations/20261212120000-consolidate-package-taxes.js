"use strict";

const createTaxTable = async (queryInterface, Sequelize, tableName) => {
  await queryInterface.createTable(tableName, {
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
  await queryInterface.addIndex(tableName, ["is_active"], {
    name: `idx_${tableName}_is_active`,
  });
};

const createPackageTaxTable = async (
  queryInterface,
  Sequelize,
  tableName,
  packageKey,
  packageTable,
  taxKey,
  taxTable,
) => {
  await queryInterface.createTable(tableName, {
    [packageKey]: {
      type: Sequelize.INTEGER,
      allowNull: false,
      primaryKey: true,
      references: { model: packageTable, key: "id" },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },
    [taxKey]: {
      type: Sequelize.INTEGER,
      allowNull: false,
      primaryKey: true,
      references: { model: taxTable, key: "id" },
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
  await queryInterface.addIndex(tableName, [taxKey], {
    name: `idx_${tableName}_${taxKey}`,
  });
};

module.exports = {
  async up(queryInterface, Sequelize) {
    await createTaxTable(queryInterface, Sequelize, "taxes");

    await queryInterface.dropTable("radio_package_taxes");
    await queryInterface.dropTable("sponsor_package_taxes");
    await queryInterface.dropTable("radio_taxes");
    await queryInterface.dropTable("sponsor_taxes");

    await createPackageTaxTable(
      queryInterface,
      Sequelize,
      "radio_package_taxes",
      "radio_package_id",
      "radio_packages",
      "tax_id",
      "taxes",
    );
    await createPackageTaxTable(
      queryInterface,
      Sequelize,
      "sponsor_package_taxes",
      "sponsor_package_id",
      "sponsor_packages",
      "tax_id",
      "taxes",
    );
    await createPackageTaxTable(
      queryInterface,
      Sequelize,
      "package_taxes",
      "package_id",
      "Packages",
      "tax_id",
      "taxes",
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("package_taxes");
    await queryInterface.dropTable("radio_package_taxes");
    await queryInterface.dropTable("sponsor_package_taxes");
    await queryInterface.dropTable("taxes");

    await createTaxTable(queryInterface, Sequelize, "radio_taxes");
    await createTaxTable(queryInterface, Sequelize, "sponsor_taxes");

    await createPackageTaxTable(
      queryInterface,
      Sequelize,
      "radio_package_taxes",
      "radio_package_id",
      "radio_packages",
      "radio_tax_id",
      "radio_taxes",
    );
    await createPackageTaxTable(
      queryInterface,
      Sequelize,
      "sponsor_package_taxes",
      "sponsor_package_id",
      "sponsor_packages",
      "sponsor_tax_id",
      "sponsor_taxes",
    );
  },
};
