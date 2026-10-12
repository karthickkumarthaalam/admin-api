"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("sponsor_benefits", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      name: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      slug: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      type: {
        type: Sequelize.ENUM(
          "visibility",
          "promotion",
          "advertisement",
          "content",
          "event",
        ),
        allowNull: false,
      },

      status: {
        type: Sequelize.ENUM("active", "inactive"),
        allowNull: false,
        defaultValue: "active",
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

      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex("sponsor_benefits", ["status"], {
      name: "idx_sponsor_benefits_status",
    });

    await queryInterface.addIndex("sponsor_benefits", ["type"], {
      name: "idx_sponsor_benefits_type",
    });

    await queryInterface.addIndex("sponsor_benefits", ["display_order"], {
      name: "idx_sponsor_benefits_display_order",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("sponsor_benefits");
  },
};
