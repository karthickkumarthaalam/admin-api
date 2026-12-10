module.exports = (sequelize, DataTypes) => {
  const RadioSubscriber = sequelize.define(
    "RadioSubscriber",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      email: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
          isEmail: true,
        },
      },

      phone: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      company_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      address1: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      address2: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      city: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      state: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      postal_code: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      country: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      tableName: "radio_subscribers",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  RadioSubscriber.associate = (models) => {
    RadioSubscriber.hasMany(models.RadioPackageSubscription, {
      foreignKey: "radio_subscriber_id",
      as: "subscriptions",
    });
  };

  return RadioSubscriber;
};
