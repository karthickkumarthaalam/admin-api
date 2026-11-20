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
      tableName: "sponsorship_payments",
      timestamps: true,
      underscored: true,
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
