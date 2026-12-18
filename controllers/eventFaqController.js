const db = require("../models");
const { Event, EventFaq } = db;

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim().length > 0;

exports.addFaq = async (req, res) => {
  try {
    const { event_id, question, answer } = req.body;

    if (!event_id || !isNonEmptyString(question) || !isNonEmptyString(answer)) {
      return res.status(400).json({
        status: "error",
        message: "event_id, question, and answer are required",
      });
    }

    const event = await Event.findByPk(event_id);
    if (!event) {
      return res.status(404).json({
        status: "error",
        message: "Event not found",
      });
    }

    const faq = await EventFaq.create({ event_id, question, answer });

    return res.status(201).json({
      status: "success",
      message: "Event FAQ created successfully",
      data: faq,
    });
  } catch (error) {
    console.error("Error creating event FAQ:", error);
    return res.status(500).json({
      status: "error",
      message: "Failed to create event FAQ",
      error: error.message,
    });
  }
};

exports.updateFaq = async (req, res) => {
  try {
    const { id } = req.params;
    const { question, answer } = req.body;
    const updates = {};

    if (question !== undefined) {
      if (!isNonEmptyString(question)) {
        return res.status(400).json({
          status: "error",
          message: "question must be a non-empty string",
        });
      }
      updates.question = question;
    }

    if (answer !== undefined) {
      if (!isNonEmptyString(answer)) {
        return res.status(400).json({
          status: "error",
          message: "answer must be a non-empty string",
        });
      }
      updates.answer = answer;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        status: "error",
        message: "At least one of question or answer is required",
      });
    }

    const faq = await EventFaq.findByPk(id);
    if (!faq) {
      return res.status(404).json({
        status: "error",
        message: "Event FAQ not found",
      });
    }

    await faq.update(updates);

    return res.status(200).json({
      status: "success",
      message: "Event FAQ updated successfully",
      data: faq,
    });
  } catch (error) {
    console.error("Error updating event FAQ:", error);
    return res.status(500).json({
      status: "error",
      message: "Failed to update event FAQ",
      error: error.message,
    });
  }
};

exports.listFaqsByEventId = async (req, res) => {
  try {
    const { event_id } = req.params;
    const event = await Event.findByPk(event_id);

    if (!event) {
      return res.status(404).json({
        status: "error",
        message: "Event not found",
      });
    }

    const faqs = await EventFaq.findAll({
      where: { event_id },
      order: [["id", "ASC"]],
    });

    return res.status(200).json({
      status: "success",
      message: "Event FAQs fetched successfully",
      data: faqs,
    });
  } catch (error) {
    console.error("Error fetching event FAQs:", error);
    return res.status(500).json({
      status: "error",
      message: "Failed to fetch event FAQs",
      error: error.message,
    });
  }
};

exports.deleteFaq = async (req, res) => {
  try {
    const { id } = req.params;
    const faq = await EventFaq.findByPk(id);

    if (!faq) {
      return res.status(404).json({
        status: "error",
        message: "Event FAQ not found",
      });
    }

    await faq.destroy();

    return res.status(200).json({
      status: "success",
      message: "Event FAQ deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting event FAQ:", error);
    return res.status(500).json({
      status: "error",
      message: "Failed to delete event FAQ",
      error: error.message,
    });
  }
};
