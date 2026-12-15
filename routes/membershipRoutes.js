const express = require("express");
const membershipController = require("../controllers/membershipController");
const {
  authenticateToken,
  verifyToken,
} = require("../middlewares/authMiddleware");

const router = express.Router();

router.get("/", authenticateToken, membershipController.getAllMemberships);
router.post(
  "/member",
  verifyToken,
  membershipController.createMemberMembership,
);
router.get(
  "/member/:member_id",
  verifyToken,
  membershipController.getMembershipsByMemberId,
);
router.post(
  "/member/:member_id",
  authenticateToken,
  membershipController.createMembership,
);
router.post(
  "/:id/payments",
  authenticateToken,
  membershipController.addMembershipPayment,
);
router.post(
  "/:id/payment-link",
  authenticateToken,
  membershipController.sendMembershipPaymentLink,
);
router.patch(
  "/:id/negotiated-amount",
  authenticateToken,
  membershipController.updateNegotiatedAmount,
);
router.patch(
  "/:id/status",
  authenticateToken,
  membershipController.updateMembershipStatus,
);
router.patch(
  "/cancel/:id",
  authenticateToken,
  membershipController.cancelMembership,
);

module.exports = router;
