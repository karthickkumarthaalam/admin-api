"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("radio_custom_quote_requests", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      member_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "Members",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },

      member_number: {
        type: Sequelize.STRING(6),
        allowNull: false,
      },

      member_name: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      member_email: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      member_phone: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      feature_title: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      start_time: {
        type: Sequelize.TIME,
        allowNull: false,
      },

      end_time: {
        type: Sequelize.TIME,
        allowNull: false,
      },

      spots_per_day: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },

      start_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },

      end_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },

      estimated_total: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },

      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
      },

      status: {
        type: Sequelize.ENUM("pending", "contacted"),
        allowNull: false,
        defaultValue: "pending",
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
      "radio_custom_quote_requests",
      ["member_id"],
      { name: "radio_custom_quote_requests_member_idx" },
    );
    await queryInterface.addIndex(
      "radio_custom_quote_requests",
      ["status", "created_at"],
      { name: "radio_custom_quote_requests_status_created_idx" },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("radio_custom_quote_requests");
  },
};
