const express = require("express");
const routes = express.Router();
const upload = require("../middlewares/uploadPdf");
const careerController = require("../controllers/careersController");
const { careerApplication } = require("../middlewares/rateLimiters");

routes.post(
  "/",
  careerApplication,
  upload.fields([{ name: "resume", maxCount: 1 }]),
  careerController.createApplication,
);
routes.get("/", careerController.getAllApplications);

module.exports = routes;
