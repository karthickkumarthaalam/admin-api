const express = require("express");

const router = express.Router();

const DonationValueController = require("../controllers/donationValueController");

router.post("/", DonationValueController.createDonationValue);
router.get("/", DonationValueController.getDonationValues);
router.get("/active", DonationValueController.getActiveDonationValues);
router.get("/:id", DonationValueController.getDonationValueById);
router.patch("/:id/status", DonationValueController.updateDonationStatus);
router.put("/:id", DonationValueController.updateDonationValue);
router.delete("/:id", DonationValueController.deleteDonationValue);

module.exports = router;
