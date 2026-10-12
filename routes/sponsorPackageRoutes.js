const express = require("express");
const sponsorPackageController = require("../controllers/sponsorPackageController");

const router = express.Router();

router.get("/", sponsorPackageController.getAllPackages);
router.get("/:id", sponsorPackageController.getPackageById);
router.post("/", sponsorPackageController.createPackage);
router.put("/:id", sponsorPackageController.updatePackage);
router.delete("/:id", sponsorPackageController.deletePackage);
router.patch("/:id/status", sponsorPackageController.updatePackageStatus);

module.exports = router;
