import { Router } from "express";
import { getExams, getExam, createExam, updateExam, deleteExam, startExam } from "../controllers/examController.js";
import { protect, instructorOnly, studentOnly } from "../middleware/auth.js";
import { validateExamPayload } from "../validators/examRules.js";

const router = Router();
router.use(protect);   // every exam route needs a signed-in user
router.get("/", getExams);                                                              // list (students: published, instructors: own)
router.post("/", instructorOnly, validateExamPayload(), createExam);                    // create (the whole exam is validated first)
router.post("/:id/start", studentOnly, startExam);                                      // student starts the exam
router.get("/:id", instructorOnly, getExam);                                            // full exam for editing
router.put("/:id", instructorOnly, validateExamPayload({ isUpdate: true }), updateExam); // update
router.delete("/:id", instructorOnly, deleteExam);                                      // delete
export default router;
