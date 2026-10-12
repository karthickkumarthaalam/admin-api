const express = require("express");
const router = express.Router();
const programQuestion = require("../controllers/programQuestionController");
const { pollVote, pollFeedback } = require("../middlewares/rateLimiters");

router.post("/", programQuestion.createProgramQuestion);
router.get("/", programQuestion.getAllProgramQuestions);
router.get("/question/:question_id", programQuestion.getProgramResults);
router.get("/program/:radio_program_id", programQuestion.getProgramQuestions);

router.get(
  "/program/:radio_program_id/active",
  programQuestion.getActiveProgramQuestionsPublic,
);

router.post("/vote", pollVote, programQuestion.voteForQuestion);
router.get("/results/:question_id", programQuestion.getQuestionResults);
router.post("/feedback/:question_id", pollFeedback, programQuestion.postFeedback);

router.put("/:id", programQuestion.updateProgramQuestion);
router.patch("/:id/status", programQuestion.updateStatus);
router.delete("/:id", programQuestion.deleteQuestion);

module.exports = router;
