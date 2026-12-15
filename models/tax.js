module.exports = (sequelize, DataTypes) => {
  const Tax = sequelize.define(
    "Tax",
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
      tableName: "taxes",
      timestamps: true,
      underscored: true,
    },
  );

  Tax.associate = (models) => {
    Tax.belongsToMany(models.Package, {
      through: models.PackageTax,
      foreignKey: "tax_id",
      otherKey: "package_id",
      as: "packages",
    });
    Tax.belongsToMany(models.SponsorPackage, {
      through: models.SponsorPackageTax,
      foreignKey: "tax_id",
      otherKey: "sponsor_package_id",
      as: "sponsor_packages",
    });
    Tax.belongsToMany(models.RadioPackage, {
      through: models.RadioPackageTax,
      foreignKey: "tax_id",
      otherKey: "radio_package_id",
      as: "radio_packages",
    });
  };

  return Tax;
};
