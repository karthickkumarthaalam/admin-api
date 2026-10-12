"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("sponsor_package_benefits", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      sponsor_package_id: {
        type: Sequelize.INTEGER,
        allowNull: false,

        references: {
          model: "sponsor_packages",
          key: "id",
        },

        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },

      benefit_id: {
        type: Sequelize.INTEGER,
        allowNull: false,

        references: {
          model: "sponsor_benefits",
          key: "id",
        },

        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },

      value: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      display_order: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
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

    await queryInterface.addConstraint("sponsor_package_benefits", {
      fields: ["sponsor_package_id", "benefit_id"],
      type: "unique",
      name: "uq_sponsor_package_benefit",
    });

    await queryInterface.addIndex(
      "sponsor_package_benefits",
      ["sponsor_package_id"],
      {
        name: "idx_sponsor_package_benefits_package",
      },
    );

    await queryInterface.addIndex("sponsor_package_benefits", ["benefit_id"], {
      name: "idx_sponsor_package_benefits_benefit",
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("sponsor_package_benefits");
  },
};
