const express = require("express");
const taxController = require("../controllers/taxController");
const { authenticateToken } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

router.post("/", taxController.createTax);
router.get("/", taxController.getAllTaxes);
router.get("/:id", taxController.getTaxById);
router.patch("/:id", taxController.updateTax);
router.delete("/:id", taxController.deleteTax);
router.patch("/:id/toggle-status", taxController.toggleTaxStatus);

module.exports = router;
