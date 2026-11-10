const express = require("express");
const router = express.Router();

const specialShowsController = require("../controllers/specialShowsController");
const uploadImage = require("../middlewares/uploadImages");
const { authenticateToken } = require("../middlewares/authMiddleware");

router.get("/upcoming", specialShowsController.getUpcomingSpecialShowsPublic);

router.get("/current", specialShowsController.getCurrentSpecialShow);

// Protected routes
router.use(authenticateToken);

router.get("/", specialShowsController.getAllSpecialShows);

router.get("/:id", specialShowsController.getSpecialShowById);

router.post(
  "/create",
  uploadImage("uploads/specialShows", {
    mode: "fields",
    fieldsConfig: [{ name: "image", maxCount: 1 }],
  }),
  specialShowsController.createSpecialShow,
);

router.patch("/:id/status", specialShowsController.updateStatus);

router.put(
  "/:id",
  uploadImage("uploads/specialShows", {
    mode: "fields",
    fieldsConfig: [{ name: "image", maxCount: 1 }],
  }),
  specialShowsController.updateSpecialShow,
);

router.delete("/:id", specialShowsController.deleteSpecialShow);

module.exports = router;
