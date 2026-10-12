module.exports = (sequelize, DataTypes) => {
  const Sponsor = sequelize.define(
    "Sponsor",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      email: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      phone: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      address1: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      address2: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      city: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      state: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      country: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      company: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      website: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      logo: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      status: {
        type: DataTypes.ENUM("active", "inactive"),
        allowNull: false,
        defaultValue: "active",
      },
    },
    {
      tableName: "sponsors",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  Sponsor.associate = (models) => {
    Sponsor.hasMany(models.Sponsorship, {
      foreignKey: "sponsor_id",
      as: "sponsorships",
    });
  };

  return Sponsor;
};
