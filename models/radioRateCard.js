module.exports = (sequelize, DataTypes) => {
  const RadioRateCard = sequelize.define(
    "RadioRateCard",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      currency: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: "CHF",
      },
    },
    {
      tableName: "radio_rate_cards",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  RadioRateCard.associate = (models) => {
    RadioRateCard.hasMany(models.RadioRateCardSlot, {
      foreignKey: "radio_rate_card_id",
      as: "slots",
      onDelete: "CASCADE",
      hooks: true,
    });
  };

  return RadioRateCard;
};
