"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("memberships", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      reference_code: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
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
      package_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "Packages",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      duration: {
        type: Sequelize.ENUM("month", "year"),
        allowNull: false,
      },
      amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },
      negotiated_amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: true,
      },
      amount_paid: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
      },
      payment_status: {
        type: Sequelize.ENUM("unpaid", "partial", "paid"),
        allowNull: false,
        defaultValue: "unpaid",
      },
      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
        defaultValue: "CHF",
      },
      start_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      end_date: {
        type: Sequelize.DATEONLY,
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM(
          "draft",
          "active",
          "paused",
          "expired",
          "cancelled",
        ),
        allowNull: false,
        defaultValue: "draft",
      },
      cancelled_at: {
        type: Sequelize.DATE,
        allowNull: true,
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

    await queryInterface.addIndex("memberships", ["member_id"], {
      name: "idx_memberships_member",
    });
    await queryInterface.addIndex("memberships", ["package_id"], {
      name: "idx_memberships_package",
    });
    await queryInterface.addIndex("memberships", ["status"], {
      name: "idx_memberships_status",
    });
    await queryInterface.addIndex("memberships", ["payment_status"], {
      name: "idx_memberships_payment_status",
    });

    await queryInterface.createTable("membership_payments", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      membership_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "memberships",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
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

    await queryInterface.addIndex(
      "membership_payments",
      ["membership_id"],
      { name: "idx_membership_payments_membership" },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("membership_payments");
    await queryInterface.dropTable("memberships");
  },
};
