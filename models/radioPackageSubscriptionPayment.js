module.exports = (sequelize, DataTypes) => {
  const RadioPackageSubscriptionPayment = sequelize.define(
    "RadioPackageSubscriptionPayment",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      radio_package_subscription_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },

      payment_method: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      reference: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      paid_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: "radio_package_subscription_payments",
      timestamps: true,
      underscored: true,
    },
  );

  RadioPackageSubscriptionPayment.associate = (models) => {
    RadioPackageSubscriptionPayment.belongsTo(
      models.RadioPackageSubscription,
      {
        foreignKey: "radio_package_subscription_id",
        as: "subscription",
      },
    );
  };

  return RadioPackageSubscriptionPayment;
};
