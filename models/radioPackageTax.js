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

    RadioPackageTax.belongsTo(models.Tax, {
      foreignKey: "tax_id",
      as: "tax",
    });
  };

  return RadioPackageTax;
};
