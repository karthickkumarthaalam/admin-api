module.exports = (sequelize, DataTypes) => {
  const SponsorshipPayment = sequelize.define(
    "SponsorshipPayment",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      sponsorship_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      payment_reference: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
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

      payment_type: {
        type: DataTypes.ENUM("initial", "recurring"),
        allowNull: false,
        defaultValue: "initial",
      },

      payment_status: {
        type: DataTypes.ENUM(
          "pending",
          "paid",
          "failed",
          "cancelled",
          "refunded",
        ),
        allowNull: false,
        defaultValue: "pending",
      },

      payment_method: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_invoice_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_payment_intent_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_charge_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_checkout_session_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      receipt_url: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      paid_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      failure_reason: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "sponsorship_payments",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  SponsorshipPayment.associate = (models) => {
    SponsorshipPayment.belongsTo(models.Sponsorship, {
      foreignKey: "sponsorship_id",
      as: "sponsorship",
    });
  };

  return SponsorshipPayment;
};
