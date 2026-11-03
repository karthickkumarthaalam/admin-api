module.exports = (sequelize, DataTypes) => {
  const DonationCheckoutAttempt = sequelize.define(
    "DonationCheckoutAttempt",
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

      status: {
        type: DataTypes.ENUM("pending", "completed", "expired", "failed"),
        allowNull: false,
        defaultValue: "pending",
      },

      stripe_session_id: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
      },

      stripe_customer_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_subscription_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      donation_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
          model: "donations",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },

      expires_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      completed_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      failure_reason: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "donation_checkout_attempts",
      underscored: true,
      paranoid: true,
    },
  );

  DonationCheckoutAttempt.associate = (models) => {
    DonationCheckoutAttempt.belongsTo(models.Donation, {
      foreignKey: "donation_id",
      as: "donation",
    });
  };

  return DonationCheckoutAttempt;
};
