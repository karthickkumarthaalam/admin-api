const express = require("express");
const radioSubscriberController = require("../controllers/radioSubscriberController");
const {
  authenticateToken,
  verifyToken,
} = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/", radioSubscriberController.createRadioSubscriber);
router.get(
  "/member/:member_id",
  verifyToken,
  radioSubscriberController.getRadioSubscriberByMemberId,
);

router.use(authenticateToken);

router.get("/", radioSubscriberController.getAllRadioSubscribers);

router.get("/:id", radioSubscriberController.getRadioSubscriberById);
router.patch("/:id", radioSubscriberController.updateRadioSubscriber);
router.delete("/:id", radioSubscriberController.deleteRadioSubscriber);

module.exports = router;
