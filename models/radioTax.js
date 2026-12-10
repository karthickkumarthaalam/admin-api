module.exports = (sequelize, DataTypes) => {
  const RadioTax = sequelize.define(
    "RadioTax",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      tax_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      tax_percentage: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
        validate: {
          min: 0,
          max: 100,
        },
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      tableName: "radio_taxes",
      timestamps: true,
      underscored: true,
    },
  );

  RadioTax.associate = (models) => {
    RadioTax.belongsToMany(models.RadioPackage, {
      through: models.RadioPackageTax,
      foreignKey: "radio_tax_id",
      otherKey: "radio_package_id",
      as: "radio_packages",
    });

    RadioTax.hasMany(models.RadioPackageTax, {
      foreignKey: "radio_tax_id",
      as: "package_tax_mappings",
    });
  };

  return RadioTax;
};
