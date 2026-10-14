const express = require("express");
const bodyParser = require("body-parser");
const donationController = require("../controllers/donationwebook.controller");

const router = express.Router();

router.post(
  "/",
  bodyParser.raw({ type: "application/json" }),
  donationController.webhookHandler,
);

module.exports = router;
