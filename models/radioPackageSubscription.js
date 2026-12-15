module.exports = (sequelize, DataTypes) => {
  const RadioPackageSubscription = sequelize.define(
    "RadioPackageSubscription",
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

      radio_subscriber_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      member_id: {
        type: DataTypes.STRING(6),
        allowNull: true,
      },

      radio_package_duration_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      duration_title: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      selected_features: {
        type: DataTypes.TEXT,
        allowNull: false,
        get() {
          const value = this.getDataValue("selected_features");
          return value ? JSON.parse(value) : [];
        },
        set(value) {
          this.setDataValue("selected_features", JSON.stringify(value));
        },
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
      tableName: "radio_package_subscriptions",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  RadioPackageSubscription.associate = (models) => {
    RadioPackageSubscription.belongsTo(models.RadioSubscriber, {
      foreignKey: "radio_subscriber_id",
      as: "subscriber",
    });

    RadioPackageSubscription.belongsTo(models.Members, {
      foreignKey: "member_id",
      targetKey: "member_id",
      as: "member",
    });

    RadioPackageSubscription.belongsTo(models.RadioPackageDuration, {
      foreignKey: "radio_package_duration_id",
      as: "duration",
    });

    RadioPackageSubscription.hasMany(
      models.RadioPackageSubscriptionPayment,
      {
        foreignKey: "radio_package_subscription_id",
        as: "payments",
      },
    );
  };

  return RadioPackageSubscription;
};
