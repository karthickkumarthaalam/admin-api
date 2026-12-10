module.exports = (sequelize, DataTypes) => {
  const RadioRateCardSlot = sequelize.define(
    "RadioRateCardSlot",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      radio_rate_card_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "radio_rate_cards",
          key: "id",
        },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },

      start_time: {
        type: DataTypes.TIME,
        allowNull: false,
      },

      end_time: {
        type: DataTypes.TIME,
        allowNull: false,
      },

      weekday_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        validate: {
          min: 0,
        },
      },

      saturday_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        validate: {
          min: 0,
        },
      },

      sunday_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        validate: {
          min: 0,
        },
      },
    },
    {
      tableName: "radio_rate_card_slots",
      timestamps: true,
      underscored: true,

      indexes: [
        {
          unique: true,
          fields: ["radio_rate_card_id", "start_time"],
        },
      ],
    },
  );

  RadioRateCardSlot.associate = (models) => {
    RadioRateCardSlot.belongsTo(models.RadioRateCard, {
      foreignKey: "radio_rate_card_id",
      as: "rate_card",
    });
  };

  return RadioRateCardSlot;
};
