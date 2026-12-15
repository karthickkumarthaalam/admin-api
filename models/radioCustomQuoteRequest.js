module.exports = (sequelize, DataTypes) => {
  const RadioCustomQuoteRequest = sequelize.define(
    "RadioCustomQuoteRequest",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      member_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      member_number: {
        type: DataTypes.STRING(6),
        allowNull: false,
      },

      member_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      member_email: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      member_phone: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      feature_title: {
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

      spots_per_day: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      start_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },

      end_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },

      estimated_total: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },

      currency: {
        type: DataTypes.STRING(3),
        allowNull: false,
      },

      status: {
        type: DataTypes.ENUM("pending", "contacted"),
        allowNull: false,
        defaultValue: "pending",
      },
    },
    {
      tableName: "radio_custom_quote_requests",
      timestamps: true,
      underscored: true,
    },
  );

  RadioCustomQuoteRequest.associate = (models) => {
    RadioCustomQuoteRequest.belongsTo(models.Members, {
      foreignKey: "member_id",
      as: "member",
    });
  };

  return RadioCustomQuoteRequest;
};
