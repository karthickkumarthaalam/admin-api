module.exports = (sequelize, DataTypes) => {
  const SponsorPackageTax = sequelize.define(
    "SponsorPackageTax",
    {
      sponsor_package_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
          model: "sponsor_packages",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },

      sponsor_tax_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
          model: "sponsor_taxes",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
    },
    {
      tableName: "sponsor_package_taxes",
      timestamps: true,
      underscored: true,
    },
  );

  SponsorPackageTax.associate = (models) => {
    SponsorPackageTax.belongsTo(models.SponsorPackage, {
      foreignKey: "sponsor_package_id",
      as: "sponsor_package",
    });

    SponsorPackageTax.belongsTo(models.SponsorTax, {
      foreignKey: "sponsor_tax_id",
      as: "tax",
    });
  };

  return SponsorPackageTax;
};
