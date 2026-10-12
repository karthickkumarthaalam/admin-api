const express = require("express");
const router = express.Router();
const DonationController = require("../controllers/donationController");
const { donationCreate, donationMutation } = require("../middlewares/rateLimiters");

router.post("/", donationCreate, DonationController.createDonation);

router.get("/", DonationController.getDonations);
router.get("/:id", DonationController.getDonationById);
router.get("/:id/payments", DonationController.getDonationPayments);
router.patch("/:id/cancel-subscription", donationMutation, DonationController.cancelSubscription);
router.post("/payments/:id/refund", donationMutation, DonationController.refundDonationPayment);

module.exports = router;
