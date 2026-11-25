module.exports = (sequelize, DataTypes) => {
  const Sponsorship = sequelize.define(
    "Sponsorship",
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

      sponsor_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },

      member_id: {
        type: DataTypes.STRING(6),
        allowNull: true,
      },

      sponsor_package_id: {
        type: DataTypes.INTEGER,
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
      tableName: "sponsorships",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  Sponsorship.associate = (models) => {
    Sponsorship.belongsTo(models.Sponsor, {
      foreignKey: "sponsor_id",
      as: "sponsor",
    });

    Sponsorship.belongsTo(models.Members, {
      foreignKey: "member_id",
      targetKey: "member_id",
      as: "member",
    });

    Sponsorship.belongsTo(models.SponsorPackage, {
      foreignKey: "sponsor_package_id",
      as: "sponsor_package",
    });

    Sponsorship.hasMany(models.SponsorshipPayment, {
      foreignKey: "sponsorship_id",
      as: "payments",
    });
  };

  return Sponsorship;
};
