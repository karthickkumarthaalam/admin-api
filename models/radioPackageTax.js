module.exports = (sequelize, DataTypes) => {
  const RadioPackageTax = sequelize.define(
    "RadioPackageTax",
    {
      radio_package_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
          model: "radio_packages",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      radio_tax_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
          model: "radio_taxes",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
    },
    {
      tableName: "radio_package_taxes",
      timestamps: true,
      underscored: true,
    },
  );

  RadioPackageTax.associate = (models) => {
    RadioPackageTax.belongsTo(models.RadioPackage, {
      foreignKey: "radio_package_id",
      as: "radio_package",
    });

    RadioPackageTax.belongsTo(models.RadioTax, {
      foreignKey: "radio_tax_id",
      as: "tax",
    });
  };

  return RadioPackageTax;
};
