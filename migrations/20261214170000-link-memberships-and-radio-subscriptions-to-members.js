"use strict";

const removeMembershipMemberForeignKeys = async (queryInterface) => {
  const [constraints] = await queryInterface.sequelize.query(
    `SELECT CONSTRAINT_NAME
     FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'memberships'
       AND COLUMN_NAME = 'member_id'
       AND REFERENCED_TABLE_NAME IS NOT NULL`,
  );
  for (const { CONSTRAINT_NAME: name } of constraints) {
    await queryInterface.removeConstraint("memberships", name);
  }
};

module.exports = {
  async up(queryInterface, Sequelize) {
    await removeMembershipMemberForeignKeys(queryInterface);
    await queryInterface.removeIndex("memberships", "idx_memberships_member");
    await queryInterface.removeColumn("memberships", "member_id");
    await queryInterface.addColumn("memberships", "member_id", {
      type: Sequelize.STRING(6),
      allowNull: false,
    });
    await queryInterface.addIndex("memberships", ["member_id"], {
      name: "idx_memberships_member",
    });
    await queryInterface.addConstraint("memberships", {
      fields: ["member_id"],
      type: "foreign key",
      name: "fk_memberships_member_code",
      references: { table: "Members", field: "member_id" },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    });

    await queryInterface.addColumn("radio_package_subscriptions", "member_id", {
      type: Sequelize.STRING(6),
      allowNull: true,
    });
    await queryInterface.addIndex(
      "radio_package_subscriptions",
      ["member_id"],
      { name: "idx_radio_package_subscriptions_member" },
    );
    await queryInterface.addConstraint("radio_package_subscriptions", {
      fields: ["member_id"],
      type: "foreign key",
      name: "fk_radio_package_subscriptions_member_code",
      references: { table: "Members", field: "member_id" },
      onUpdate: "CASCADE",
      onDelete: "SET NULL",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeConstraint(
      "radio_package_subscriptions",
      "fk_radio_package_subscriptions_member_code",
    );
    await queryInterface.removeIndex(
      "radio_package_subscriptions",
      "idx_radio_package_subscriptions_member",
    );
    await queryInterface.removeColumn(
      "radio_package_subscriptions",
      "member_id",
    );

    await queryInterface.removeConstraint(
      "memberships",
      "fk_memberships_member_code",
    );
    await queryInterface.removeIndex("memberships", "idx_memberships_member");
    await queryInterface.removeColumn("memberships", "member_id");
    await queryInterface.addColumn("memberships", "member_id", {
      type: Sequelize.INTEGER,
      allowNull: false,
    });
    await queryInterface.addIndex("memberships", ["member_id"], {
      name: "idx_memberships_member",
    });
    await queryInterface.addConstraint("memberships", {
      fields: ["member_id"],
      type: "foreign key",
      name: "fk_memberships_member_id",
      references: { table: "Members", field: "id" },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    });
  },
};
