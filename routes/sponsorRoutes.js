const express = require("express");

const router = express.Router();

const sponsorController = require("../controllers/sponsorController");

const {
  authenticateToken,
  verifyToken,
} = require("../middlewares/authMiddleware");

const uploadImage = require("../middlewares/uploadImages");

router.post(
  "/member",
  verifyToken,
  uploadImage("uploads/sponsors", {
    mode: "fields",
    fieldsConfig: [{ name: "logo", maxCount: 1 }],
  }),
  sponsorController.createMemberSponsorship,
);

router.get(
  "/member/:member_id",
  verifyToken,
  sponsorController.getSponsorshipsByMemberId,
);

router.use(authenticateToken);

router.post(
  "/",
  uploadImage("uploads/sponsors", {
    mode: "fields",
    fieldsConfig: [{ name: "logo", maxCount: 1 }],
  }),
  sponsorController.createSponsorSponsorship,
);

router.get("/", sponsorController.getAllSponsors);

router.get("/:id", sponsorController.getSponsorById);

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
