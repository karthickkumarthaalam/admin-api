const express = require("express");
const router = express.Router();
const visitorController = require("../controllers/visitorsController");
const { visitorTracking } = require("../middlewares/rateLimiters");

router.post("/", visitorTracking, visitorController.trackVisit);
router.get("/all", visitorController.getAllVisitors);
router.get("/report", visitorController.getVisitorReport);

module.exports = router;
