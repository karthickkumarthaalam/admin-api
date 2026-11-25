module.exports = (sequelize, DataTypes) => {
  const SponsorPackage = sequelize.define(
    "SponsorPackage",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      title: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      subtitle: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },

      discounted_amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },

      contact_us: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      features: {
        type: DataTypes.TEXT,
        allowNull: true,
        get() {
          const value = this.getDataValue("features");
          return value ? JSON.parse(value) : [];
        },
        set(value) {
          this.setDataValue("features", JSON.stringify(value));
        },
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

    SponsorPackage.belongsToMany(models.SponsorTax, {
      through: models.SponsorPackageTax,
      foreignKey: "sponsor_package_id",
      otherKey: "sponsor_tax_id",
      as: "taxes",
    });

    SponsorPackage.hasMany(models.SponsorPackageTax, {
      foreignKey: "sponsor_package_id",
      as: "tax_mappings",
    });
  };

  return SponsorPackage;
};
