const express = require("express");

const router = express.Router();

const sponsorshipController = require("../controllers/sponsorshipController");

const { authenticateToken } = require("../middlewares/authMiddleware");
const { sponsorshipAction } = require("../middlewares/rateLimiters");

router.get("/", authenticateToken, sponsorshipController.getAllSponsorships);

router.get("/:id", authenticateToken, sponsorshipController.getSponsorshipById);

router.post(
  "/sponsor/:sponsor_id/checkout",
  sponsorshipAction,
  authenticateToken,
  sponsorshipController.createSponsorshipCheckout,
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

router.post(
  "/payments/:id/refund",
  sponsorshipAction,
  authenticateToken,
  sponsorshipController.refundSponsorshipPayment,
);

module.exports = router;
