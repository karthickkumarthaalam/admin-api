module.exports = (sequelize, DataTypes) => {
  const RadioPackageDuration = sequelize.define(
    "RadioPackageDuration",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      radio_package_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      title: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },

      features: {
        type: DataTypes.TEXT,
        allowNull: false,
        get() {
          const value = this.getDataValue("features");
          return value ? JSON.parse(value) : [];
        },
        set(value) {
          this.setDataValue("features", JSON.stringify(value));
        },
      },

      display_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },

      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      tableName: "radio_package_durations",
      timestamps: true,
      underscored: true,
    },
  );

  RadioPackageDuration.associate = (models) => {
    RadioPackageDuration.belongsTo(models.RadioPackage, {
      foreignKey: "radio_package_id",
      as: "radio_package",
    });

    RadioPackageDuration.hasMany(models.RadioPackageSubscription, {
      foreignKey: "radio_package_duration_id",
      as: "subscriptions",
    });
  };

  return RadioPackageDuration;
};
