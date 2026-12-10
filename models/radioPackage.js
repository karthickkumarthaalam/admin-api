module.exports = (sequelize, DataTypes) => {
  const RadioPackage = sequelize.define(
    "RadioPackage",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      title: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      subtitle: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      contact_us: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      currency: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: "CHF",
      },

      status: {
        type: DataTypes.ENUM("active", "inactive"),
        allowNull: false,
        defaultValue: "inactive",
      },

      display_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
    },
    {
      tableName: "radio_packages",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  RadioPackage.associate = (models) => {
    RadioPackage.hasMany(models.RadioPackageDuration, {
      foreignKey: "radio_package_id",
      as: "durations",
    });

    RadioPackage.belongsToMany(models.RadioTax, {
      through: models.RadioPackageTax,
      foreignKey: "radio_package_id",
      otherKey: "radio_tax_id",
      as: "taxes",
    });

    RadioPackage.hasMany(models.RadioPackageTax, {
      foreignKey: "radio_package_id",
      as: "tax_mappings",
    });
  };

  return RadioPackage;
};
