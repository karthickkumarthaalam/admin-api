const express = require("express");
const router = express.Router();
const transactionController = require("../controllers/transactionController");
const { verifyToken } = require("../middlewares/authMiddleware");
const { transactionRefund, refundRequest } = require("../middlewares/rateLimiters");


router.get("/", transactionController.getAllTransactions);
router.get("/buy-package-report", verifyToken, transactionController.getMemberPackageTransactions);
router.post("/process-refund", transactionRefund, transactionController.refundPayment);
router.post("/request-refund", refundRequest, transactionController.requestRefund);
router.post("/reject-refund", transactionRefund, transactionController.rejectRefund);

module.exports = router;
