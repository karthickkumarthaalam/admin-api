module.exports = (sequelize, DataTypes) => {
  const DonationPayment = sequelize.define(
    "DonationPayment",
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

      member_id: {
        type: DataTypes.STRING(6),
        allowNull: true,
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
        type: DataTypes.STRING(10),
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

      is_manual: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      stripe_session_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_payment_intent_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      stripe_invoice_id: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
      },

      stripe_charge_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      receipt_url: {
        type: DataTypes.STRING,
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
      tableName: "donation_payments",
      underscored: true,
      paranoid: true,
    },
  );

  DonationPayment.associate = (models) => {
    DonationPayment.belongsTo(models.Donation, {
      foreignKey: "donation_id",
      as: "donation",
    });
  };

  return DonationPayment;
};
