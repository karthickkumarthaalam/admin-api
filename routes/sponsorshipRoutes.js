const express = require("express");

const router = express.Router();

const sponsorshipController = require("../controllers/sponsorshipController");

const { authenticateToken } = require("../middlewares/authMiddleware");

router.post(
  "/:id/payments",
  authenticateToken,
  sponsorshipController.addSponsorshipPayment,
);

router.post(
  "/:id/payment-link",
  authenticateToken,
  sponsorshipController.sendSponsorshipPaymentLink,
);

router.patch(
  "/:id/negotiated-amount",
  authenticateToken,
  sponsorshipController.updateNegotiatedAmount,
);

router.post(
  "/sponsor/:sponsor_id",
  authenticateToken,
  sponsorshipController.createSponsorship,
);

router.patch(
  "/cancel/:id",
  authenticateToken,
  sponsorshipController.cancelSponsorship,
);

module.exports = router;
