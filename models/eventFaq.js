module.exports = (sequelize, DataTypes) => {
  const EventFaq = sequelize.define(
    "EventFaq",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      event_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "events",
          key: "id",
        },
        onDelete: "CASCADE",
      },
      question: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      answer: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
    },
    {
      tableName: "event_faqs",
      timestamps: true,
      paranoid: true,
    },
  );

  EventFaq.associate = (models) => {
    EventFaq.belongsTo(models.Event, {
      foreignKey: "event_id",
      as: "event",
    });
  };

  return EventFaq;
};
