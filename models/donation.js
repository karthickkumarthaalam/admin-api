module.exports = (sequelize, DataTypes) => {
  const Donation = sequelize.define(
    "Donation",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      reference_number: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },

      member_id: {
        type: DataTypes.STRING(6),
        allowNull: true,
      },

      donor_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      email: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      phone: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      country: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },

      currency: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: "CHF",
      },

      frequency: {
        type: DataTypes.ENUM("one_time", "monthly"),
        allowNull: false,
        defaultValue: "one_time",
      },

      is_anonymous: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      message: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      source: {
        type: DataTypes.ENUM("web", "mobile", "admin"),
        allowNull: false,
        defaultValue: "web",
      },

      is_manual: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      subscription_status: {
        type: DataTypes.ENUM(
          "active",
          "cancelled",
          "past_due",
          "unpaid",
          "incomplete",
        ),
        allowNull: true,
      },

      stripe_customer_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_subscription_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      current_period_end: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: "donations",
      underscored: true,
      paranoid: true,
    },
  );

  Donation.associate = (models) => {
    Donation.hasMany(models.DonationPayment, {
      foreignKey: "donation_id",
      as: "payments",
    });

    Donation.hasMany(models.DonationCheckoutAttempt, {
      foreignKey: "donation_id",
      as: "checkoutAttempts",
    });
  };

  return Donation;
};
