const express = require("express");
const sponsorTaxController = require("../controllers/sponsorTaxController");
const { authenticateToken } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

router.post("/", sponsorTaxController.createTax);
router.get("/", sponsorTaxController.getAllTaxes);
router.get("/:id", sponsorTaxController.getTaxById);
router.patch("/:id", sponsorTaxController.updateTax);
router.delete("/:id", sponsorTaxController.deleteTax);
router.patch("/:id/toggle-status", sponsorTaxController.toggleTaxStatus);

module.exports = router;
