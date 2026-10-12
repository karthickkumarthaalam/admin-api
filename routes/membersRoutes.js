const express = require("express");
const router = express.Router();
const memberController = require("../controllers/membersController");
const { verifyToken } = require("../middlewares/authMiddleware");
const { memberAuth } = require("../middlewares/rateLimiters");

router.post("/signup", memberAuth, memberController.signup);
router.post("/login", memberAuth, memberController.login);
router.post("/forgot-password", memberAuth, memberController.forgotPassword);
router.post("/resend-otp", memberAuth, memberController.resendOtp);
router.post("/verify-otp", memberAuth, memberController.verifyOtp);
router.post("/reset-password", memberAuth, memberController.resetPassword);

router.post("/change-password", verifyToken, memberController.changePassword);
router.post(
  "/:id/request-update-otp",
  verifyToken,
  memberController.requestUpdateOtp,
);
router.put(
  "/:id/toggle-auto-renew",
  verifyToken,
  memberController.toggleAutoRenewal,
);

router.get("/:id", verifyToken, memberController.getMemberById);
router.put("/:id", verifyToken, memberController.updateMember);

router.get("/", memberController.getAllMembers);

module.exports = router;
