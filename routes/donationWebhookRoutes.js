const express = require("express");
const bodyParser = require("body-parser");
const donationController = require("../controllers/donationController");

const router = express.Router();

router.post(
  "/",
  bodyParser.raw({ type: "application/json" }),
  donationController.webhookHandler,
);

module.exports = router;
