module.exports = (sequelize, DataTypes) => {
  const SpecialShows = sequelize.define(
    "SpecialShows",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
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

      rj_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "system_users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },

      image: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      starts_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },

      ends_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },

      status: {
        type: DataTypes.ENUM("active", "inactive"),
        allowNull: false,
        defaultValue: "active",
      },
    },
    {
      tableName: "special_shows",
      timestamps: true,
      paranoid: true,
    },
  );

  SpecialShows.associate = (models) => {
    SpecialShows.belongsTo(models.SystemUsers, {
      foreignKey: "rj_id",
      as: "system_users",
    });
  };

  return SpecialShows;
};
