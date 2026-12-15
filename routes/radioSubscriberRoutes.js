const express = require("express");
const radioSubscriberController = require("../controllers/radioSubscriberController");
const { authenticateToken } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/", radioSubscriberController.createRadioSubscriber);

router.use(authenticateToken);

router.get("/", radioSubscriberController.getAllRadioSubscribers);
router.get(
  "/member/:member_id",
  radioSubscriberController.getRadioSubscriberByMemberId,
);
router.get("/:id", radioSubscriberController.getRadioSubscriberById);
router.patch("/:id", radioSubscriberController.updateRadioSubscriber);
router.delete("/:id", radioSubscriberController.deleteRadioSubscriber);

module.exports = router;
