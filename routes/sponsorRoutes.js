const express = require("express");

const router = express.Router();

const sponsorController = require("../controllers/sponsorController");

const { authenticateToken } = require("../middlewares/authMiddleware");

const uploadImage = require("../middlewares/uploadImages");

router.get("/", sponsorController.getAllSponsors);

router.get("/:id", sponsorController.getSponsorById);

router.use(authenticateToken);

router.post(
  "/create",
  uploadImage("uploads/sponsors", {
    mode: "fields",
    fieldsConfig: [{ name: "logo", maxCount: 1 }],
  }),
  sponsorController.createSponsor,
);

router.patch(
  "/:id",
  uploadImage("uploads/sponsors", {
    mode: "fields",
    fieldsConfig: [{ name: "logo", maxCount: 1 }],
  }),
  sponsorController.updateSponsor,
);

router.delete("/:id", sponsorController.deleteSponsor);

router.patch("/status/:id", sponsorController.updateSponsorStatus);

module.exports = router;
