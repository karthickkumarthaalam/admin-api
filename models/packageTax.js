module.exports = (sequelize, DataTypes) => {
  const PackageTax = sequelize.define(
    "PackageTax",
    {
      package_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
          model: "Packages",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      tax_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
          model: "taxes",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
    },
    {
      tableName: "package_taxes",
      timestamps: true,
      underscored: true,
    },
  );

  PackageTax.associate = (models) => {
    PackageTax.belongsTo(models.Package, {
      foreignKey: "package_id",
      as: "package",
    });
    PackageTax.belongsTo(models.Tax, {
      foreignKey: "tax_id",
      as: "tax",
    });
  };

  return PackageTax;
};
