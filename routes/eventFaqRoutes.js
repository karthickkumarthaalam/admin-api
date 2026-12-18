const express = require("express");
const router = express.Router();
const eventFaqController = require("../controllers/eventFaqController");
const { authenticateToken } = require("../middlewares/authMiddleware");

router.get("/event/:event_id", eventFaqController.listFaqsByEventId);

router.use(authenticateToken);

router.post("/", eventFaqController.addFaq);
router.put("/:id", eventFaqController.updateFaq);
router.delete("/:id", eventFaqController.deleteFaq);

module.exports = router;
