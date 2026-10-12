module.exports = (sequelize, DataTypes) => {
  const SponsorPackage = sequelize.define(
    "SponsorPackage",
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

      monthly_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },

      yearly_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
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
      tableName: "sponsor_packages",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  SponsorPackage.associate = (models) => {
    SponsorPackage.hasMany(models.Sponsorship, {
      foreignKey: "sponsor_package_id",
      as: "sponsorships",
    });

    SponsorPackage.belongsToMany(models.SponsorBenefit, {
      through: models.SponsorPackageBenefit,
      foreignKey: "sponsor_package_id",
      otherKey: "benefit_id",
      as: "benefits",
    });
  };

  return SponsorPackage;
};
