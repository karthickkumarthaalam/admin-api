module.exports = (sequelize, DataTypes) => {
  const MembershipPayment = sequelize.define(
    "MembershipPayment",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      membership_id: {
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
      tableName: "membership_payments",
      timestamps: true,
      underscored: true,
    },
  );

  MembershipPayment.associate = (models) => {
    MembershipPayment.belongsTo(models.Membership, {
      foreignKey: "membership_id",
      as: "membership",
    });
  };

  return MembershipPayment;
};
