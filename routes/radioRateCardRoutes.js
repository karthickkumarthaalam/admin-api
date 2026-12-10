const express = require("express");
const router = express.Router();

const RadioRateCardController = require("../controllers/radioRateCardController");

// Radio Rate Card
router.get("/", RadioRateCardController.getRateCard);
router.post("/", RadioRateCardController.createRateCard);
router.put("/", RadioRateCardController.updateRateCard);

module.exports = router;
