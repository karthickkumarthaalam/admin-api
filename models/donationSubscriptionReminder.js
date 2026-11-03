module.exports = (sequelize, DataTypes) => {
  const DonationSubscriptionReminder = sequelize.define(
    "DonationSubscriptionReminder",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      donation_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "donations",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      stripe_subscription_id: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      billing_period_end: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      days_before: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      send_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM("pending", "processing", "sent", "cancelled"),
        allowNull: false,
        defaultValue: "pending",
      },
      attempts: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      sent_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      last_error: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "donation_subscription_reminders",
      underscored: true,
    },
  );

  DonationSubscriptionReminder.associate = (models) => {
    DonationSubscriptionReminder.belongsTo(models.Donation, {
      foreignKey: "donation_id",
      as: "donation",
    });
  };

  return DonationSubscriptionReminder;
};
