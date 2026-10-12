module.exports = (sequelize, DataTypes) => {
  const SponsorPackageBenefit = sequelize.define(
    "SponsorPackageBenefit",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      sponsor_package_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      benefit_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      value: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      display_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
    },
    {
      tableName: "sponsor_package_benefits",
      timestamps: true,
      underscored: true,
    },
  );

  SponsorPackageBenefit.associate = (models) => {
    SponsorPackageBenefit.belongsTo(models.SponsorPackage, {
      foreignKey: "sponsor_package_id",
      as: "sponsor_package",
    });

    SponsorPackageBenefit.belongsTo(models.SponsorBenefit, {
      foreignKey: "benefit_id",
      as: "benefit",
    });
  };

  return SponsorPackageBenefit;
};
