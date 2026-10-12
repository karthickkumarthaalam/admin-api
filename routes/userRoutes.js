const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");
const { adminLogin, adminRecovery, adminSignup } = require("../middlewares/rateLimiters");

router.post("/signup", adminSignup, userController.signup);
router.post("/login", adminLogin, userController.login);
router.post("/logout", userController.logout);
router.post("/forgot-password", adminRecovery, userController.forgotPassword);
router.post("/reset-password", adminRecovery, userController.resetPassword);
router.post("/reset-password2", adminRecovery, userController.resetPassword2);

module.exports = router;
