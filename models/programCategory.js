module.exports = (sequelize, DataTypes) => {
  const ProgramCategory = sequelize.define(
    "ProgramCategory",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      category: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      start_time: {
        type: DataTypes.TIME,
        allowNull: false,
      },
      end_time: {
        type: DataTypes.TIME,
        allowNull: false,
      },
      country: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("active", "in-active"),
        allowNull: false,
        defaultValue: "in-active",
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      image_url: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      mobile_image_url: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      background_color: {
        type: DataTypes.STRING(12),
        allowNull: true,
      },
    },
    {
      tableName: "program_category",
    },
  );

  ProgramCategory.associate = (models) => {
    ProgramCategory.belongsToMany(models.FlashNews, {
      through: "program_category_flash_news",
      foreignKey: "program_category_id",
      as: "flash_news",
    });
  };

  return ProgramCategory;
};
