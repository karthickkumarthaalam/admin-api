"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("radio_package_durations", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      radio_package_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "radio_packages",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },

      title: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      price: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },

      features: {
        type: Sequelize.TEXT,
        allowNull: false,
      },

      display_order: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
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

    await queryInterface.addIndex(
      "radio_package_durations",
      ["radio_package_id", "is_active", "display_order"],
      { name: "idx_radio_package_durations_package_active_order" },
    );

    const packages = await queryInterface.sequelize.query(
      "SELECT id, durations, created_at, updated_at FROM radio_packages WHERE durations IS NOT NULL",
      { type: Sequelize.QueryTypes.SELECT },
    );

    for (const radioPackage of packages) {
      const durations = JSON.parse(radioPackage.durations);
      if (!Array.isArray(durations)) {
        throw new Error(
          `Invalid duration data for radio package ${radioPackage.id}`,
        );
      }

      if (durations.length === 0) continue;

      await queryInterface.bulkInsert(
        "radio_package_durations",
        durations.map((duration, index) => ({
          radio_package_id: radioPackage.id,
          title: duration.title,
          price: duration.price,
          features: JSON.stringify(duration.features || []),
          display_order: index + 1,
          is_active: true,
          created_at: radioPackage.created_at,
          updated_at: radioPackage.updated_at,
        })),
      );
    }

    await queryInterface.removeColumn("radio_packages", "durations");
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.addColumn("radio_packages", "durations", {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    const rows = await queryInterface.sequelize.query(
      "SELECT radio_package_id, title, price, features FROM radio_package_durations WHERE is_active = 1 ORDER BY radio_package_id, display_order, id",
      { type: Sequelize.QueryTypes.SELECT },
    );
    const durationsByPackage = new Map();

    for (const row of rows) {
      const durations = durationsByPackage.get(row.radio_package_id) || [];
      durations.push({
        title: row.title,
        price: row.price,
        features: row.features ? JSON.parse(row.features) : [],
      });
      durationsByPackage.set(row.radio_package_id, durations);
    }

    for (const [radioPackageId, durations] of durationsByPackage) {
      await queryInterface.bulkUpdate(
        "radio_packages",
        { durations: JSON.stringify(durations) },
        { id: radioPackageId },
      );
    }

    await queryInterface.dropTable("radio_package_durations");
  },
};
