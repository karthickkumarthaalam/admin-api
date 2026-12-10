const express = require("express");
const radioTaxController = require("../controllers/radioTaxController");
const { authenticateToken } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

router.post("/", radioTaxController.createTax);
router.get("/", radioTaxController.getAllTaxes);
router.get("/:id", radioTaxController.getTaxById);
router.patch("/:id", radioTaxController.updateTax);
router.delete("/:id", radioTaxController.deleteTax);
router.patch("/:id/toggle-status", radioTaxController.toggleTaxStatus);

module.exports = router;
