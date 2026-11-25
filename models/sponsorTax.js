module.exports = (sequelize, DataTypes) => {
  const SponsorTax = sequelize.define(
    "SponsorTax",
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
      tableName: "sponsor_taxes",
      timestamps: true,
      underscored: true,
    },
  );

  SponsorTax.associate = (models) => {
    SponsorTax.belongsToMany(models.SponsorPackage, {
      through: models.SponsorPackageTax,
      foreignKey: "sponsor_tax_id",
      otherKey: "sponsor_package_id",
      as: "sponsor_packages",
    });

    SponsorTax.hasMany(models.SponsorPackageTax, {
      foreignKey: "sponsor_tax_id",
      as: "package_tax_mappings",
    });
  };

  return SponsorTax;
};
