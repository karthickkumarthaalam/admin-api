const express = require("express");
const bodyParser = require("body-parser");
const sponsorshipController = require("../controllers/sponsorshipController");

const router = express.Router();

router.post(
  "/",
  bodyParser.raw({ type: "application/json" }),
  sponsorshipController.sponsorshipWebhookHandler,
);

module.exports = router;
