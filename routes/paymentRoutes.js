const express = require("express");
const router = express.Router();
const paymentController = require("../controllers/paymentController");
const { verifyToken } = require("../middlewares/authMiddleware");
const { paymentInitiation } = require("../middlewares/rateLimiters");


router.post("/initiate", paymentInitiation, verifyToken, paymentController.initiatePayment);
router.get("/status/:transaction_id", verifyToken, paymentController.getPaymentStatus);


module.exports = router;
