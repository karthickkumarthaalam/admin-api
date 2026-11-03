const express = require("express");
const router = express.Router();
const DonationController = require("../controllers/donationController");
const {
  donationCreate,
  donationMutation,
} = require("../middlewares/rateLimiters");
const { authenticateToken } = require("../middlewares/authMiddleware");

router.post("/", donationCreate, DonationController.createDonation);
router.post(
  "/manual",
  authenticateToken,
  donationCreate,
  DonationController.createManualDonation,
);

router.get("/", DonationController.getDonations);
router.get("/dashboard", DonationController.getMonthlyDonationDashboard);
router.get("/member/:member_id", DonationController.getDonationsByMemberId);
router.get("/:id", DonationController.getDonationById);
router.patch(
  "/:id/cancel-subscription",
  donationMutation,
  DonationController.cancelSubscription,
);
router.patch(
  "/payments/:id/manual",
  authenticateToken,
  donationMutation,
  DonationController.updateManualDonationPayment,
);
router.post(
  "/payments/:id/refund",
  donationMutation,
  DonationController.refundDonationPayment,
);

module.exports = router;
