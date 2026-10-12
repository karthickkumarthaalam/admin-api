"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("sponsors", {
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

      email: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      phone: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      address1: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      address2: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      city: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      state: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      country: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      company: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      website: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      logo: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      status: {
        type: Sequelize.ENUM("active", "inactive"),
        allowNull: false,
        defaultValue: "active",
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

    await queryInterface.addIndex("sponsors", ["email"], {
      name: "idx_sponsors_email",
    });

    await queryInterface.addIndex("sponsors", ["phone"], {
      name: "idx_sponsors_phone",
    });

    await queryInterface.addIndex("sponsors", ["status"], {
      name: "idx_sponsors_status",
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("sponsors");
  },
};
