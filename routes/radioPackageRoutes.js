const express = require("express");
const radioPackageController = require("../controllers/radioPackageController");

const router = express.Router();

router.get("/", radioPackageController.getAllPackages);
router.get("/:id", radioPackageController.getPackageById);
router.post("/", radioPackageController.createPackage);
router.put("/:id", radioPackageController.updatePackage);
router.delete("/:id", radioPackageController.deletePackage);
router.patch("/:id/status", radioPackageController.updatePackageStatus);

module.exports = router;
