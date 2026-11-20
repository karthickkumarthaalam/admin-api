"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("sponsorships", "amount_paid", {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    });
    await queryInterface.addColumn("sponsorships", "payment_status", {
      type: Sequelize.ENUM("unpaid", "partial", "paid"),
      allowNull: false,
      defaultValue: "unpaid",
    });

    await queryInterface.createTable("sponsorship_payments", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      sponsorship_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },

      amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },

      payment_method: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      reference: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      paid_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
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

    await queryInterface.addConstraint("sponsorship_payments", {
      fields: ["sponsorship_id"],
      type: "foreign key",
      name: "fk_sponsorship_payments_sponsorship",
      references: {
        table: "sponsorships",
        field: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    });

    await queryInterface.addIndex("sponsorship_payments", ["sponsorship_id"], {
      name: "idx_sponsorship_payments_sponsorship",
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("sponsorship_payments");
    await queryInterface.removeColumn("sponsorships", "payment_status");
    await queryInterface.removeColumn("sponsorships", "amount_paid");
  },
};
