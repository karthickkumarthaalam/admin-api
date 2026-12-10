const express = require("express");
const radioPackageSubscriptionController = require("../controllers/radioPackageSubscriptionController");
const { authenticateToken } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

router.get(
  "/subscriber/:radio_subscriber_id",
  radioPackageSubscriptionController.getSubscriptionsBySubscriberId,
);
router.post(
  "/subscriber/:radio_subscriber_id",
  radioPackageSubscriptionController.createSubscription,
);
router.get("/", radioPackageSubscriptionController.getAllSubscriptions);
router.get("/:id", radioPackageSubscriptionController.getSubscriptionById);
router.post(
  "/:id/payments",
  radioPackageSubscriptionController.addSubscriptionPayment,
);
router.patch(
  "/:id/negotiated-amount",
  radioPackageSubscriptionController.updateNegotiatedAmount,
);
router.patch(
  "/cancel/:id",
  radioPackageSubscriptionController.cancelSubscription,
);

module.exports = router;
