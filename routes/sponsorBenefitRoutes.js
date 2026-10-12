const express = require("express");

const sponsorBenefitController = require("../controllers/sponsorBenefitController");

const router = express.Router();

router.get("/", sponsorBenefitController.getAllBenefits);
router.get("/:id", sponsorBenefitController.getBenefitById);
router.post("/", sponsorBenefitController.createBenefit);
router.put("/:id", sponsorBenefitController.updateBenefit);
router.delete("/:id", sponsorBenefitController.deleteBenefit);
router.patch("/:id/status", sponsorBenefitController.updateBenefitStatus);

module.exports = router;
