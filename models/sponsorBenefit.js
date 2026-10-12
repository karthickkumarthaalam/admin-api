module.exports = (sequelize, DataTypes) => {
  const SponsorBenefit = sequelize.define(
    "SponsorBenefit",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      slug: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      type: {
        type: DataTypes.ENUM(
          "visibility",
          "promotion",
          "advertisement",
          "content",
          "event",
        ),
        allowNull: false,
      },

      status: {
        type: DataTypes.ENUM("active", "inactive"),
        allowNull: false,
        defaultValue: "active",
      },

      display_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
    },
    {
      tableName: "sponsor_benefits",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  SponsorBenefit.associate = (models) => {
    SponsorBenefit.belongsToMany(models.SponsorPackage, {
      through: models.SponsorPackageBenefit,
      foreignKey: "benefit_id",
      otherKey: "sponsor_package_id",
      as: "sponsor_packages",
    });
  };

  return SponsorBenefit;
};
