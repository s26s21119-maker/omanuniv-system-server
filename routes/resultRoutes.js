import { Router } from "express";
import { submitExam, getMyResults, getAllResults, gradeWrittenAnswer } from "../controllers/resultController.js";
import { protect, studentOnly, instructorOnly } from "../middleware/auth.js";
import validateBody from "../middleware/validateBody.js";
import { GRADE_RULES } from "../validators/authRules.js";

const router = Router();
router.use(protect);   // every result route needs a signed-in user
router.post("/submit/:examId", studentOnly, submitExam);                                       // student submits answers
router.get("/my", studentOnly, getMyResults);                                                  // student's own results
router.get("/", instructorOnly, getAllResults);                                                // instructor sees all results
router.patch("/:id/grade", instructorOnly, validateBody(GRADE_RULES), gradeWrittenAnswer);     // instructor marks a written answer
export default router;
