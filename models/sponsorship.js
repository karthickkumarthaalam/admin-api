module.exports = (sequelize, DataTypes) => {
  const Sponsorship = sequelize.define(
    "Sponsorship",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      sponsor_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      sponsor_package_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      billing_interval: {
        type: DataTypes.ENUM("monthly", "yearly"),
        allowNull: false,
      },

      amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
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
          "pending_payment",
          "active",
          "past_due",
          "paused",
          "expired",
          "cancelled",
        ),
        allowNull: false,
        defaultValue: "draft",
      },

      payment_status: {
        type: DataTypes.ENUM("pending", "paid", "failed", "refunded", "waived"),
        allowNull: false,
        defaultValue: "pending",
      },

      payment_method: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_customer_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_subscription_id: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
      },

      stripe_price_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_checkout_session_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      current_period_start: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      current_period_end: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      cancelled_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      cancel_at_period_end: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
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
