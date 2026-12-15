module.exports = (sequelize, DataTypes) => {
  const Membership = sequelize.define(
    "Membership",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      reference_code: {
        type: DataTypes.UUID,
        allowNull: false,
        defaultValue: DataTypes.UUIDV4,
        unique: true,
      },
      member_id: {
        type: DataTypes.STRING(6),
        allowNull: false,
      },
      package_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      duration: {
        type: DataTypes.ENUM("month", "year"),
        allowNull: false,
      },
      amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      negotiated_amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
      amount_paid: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
      },
      balance_due: {
        type: DataTypes.VIRTUAL,
        get() {
          const amount = Number(
            this.getDataValue("negotiated_amount") ??
              this.getDataValue("amount"),
          );
          const amountPaid = Number(this.getDataValue("amount_paid"));
          return Math.max(amount - amountPaid, 0).toFixed(2);
        },
      },
      payment_status: {
        type: DataTypes.ENUM("unpaid", "partial", "paid"),
        allowNull: false,
        defaultValue: "unpaid",
      },
      currency: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: "CHF",
      },
      start_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      end_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM(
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
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: "memberships",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  Membership.associate = (models) => {
    Membership.belongsTo(models.Members, {
      foreignKey: "member_id",
      targetKey: "member_id",
      as: "member",
    });
    Membership.belongsTo(models.Package, {
      foreignKey: "package_id",
      as: "package",
    });
    Membership.hasMany(models.MembershipPayment, {
      foreignKey: "membership_id",
      as: "payments",
    });
  };

  return Membership;
};
