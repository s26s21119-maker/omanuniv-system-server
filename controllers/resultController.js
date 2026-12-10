import Exam from "../models/Exam.js";
import Result from "../models/Result.js";
import Attempt from "../models/Attempt.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { calculateResult, calculateGrade } from "../utils/grading.js";

const GRACE_MS = 30 * 1000;

// Student submits answers: validate them, calculate the score on the server and store the result.
export const submitExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.examId, published: true });
  if (!exam) throw new AppError("Exam not found or not published", 404);
  if (!Array.isArray(req.body.answers)) throw new AppError("answers must be an array", 400);
  if (await Result.exists({ student: req.user._id, exam: exam._id })) throw new AppError("You have already submitted this exam", 409);

  // The student must have started the exam and must not exceed the time
  const attempt = await Attempt.findOne({ student: req.user._id, exam: exam._id });
  if (!attempt) throw new AppError("Start the exam before submitting it", 400);
  if (Date.now() > attempt.expiresAt.getTime() + GRACE_MS) throw new AppError("Time is over for this exam", 400);

  // Check every submitted answer: the question must belong to this exam, appear once, and have a valid value
  const questionMap = new Map(exam.questions.map(q => [String(q._id), q]));
  const seen = new Set();
  for (const answer of req.body.answers) {
    const id = String(answer?.questionId);
    const question = questionMap.get(id);
    if (!question) throw new AppError("Invalid answer data", 400);
    if (seen.has(id)) throw new AppError("Each question can be answered only once", 400);
    seen.add(id);
    if (question.type === "mcq") {
      const opt = answer.selectedOption;
      if (!Number.isInteger(opt) || opt < 0 || opt >= question.options.length) throw new AppError("Select a valid option for every answered MCQ", 400);
    } else if (typeof answer.writtenAnswer !== "string" || answer.writtenAnswer.length > 5000) throw new AppError("A written answer must be text of at most 5000 characters", 400);
  }

  // The server calculates the score; any score sent by the browser is ignored
  // Keep the location the student shared when starting (location-based exams only)
  const startLocation = attempt.toObject().location;
  const location = startLocation?.distanceMeters !== undefined ? startLocation : undefined;
  const result = await Result.create({ student: req.user._id, exam: exam._id, ...(location ? { location } : {}), ...calculateResult(exam, req.body.answers) });
  attempt.submitted = true; await attempt.save();
  res.status(201).json(await result.populate([{ path: "exam", select: "title subject examDate" }, { path: "student", select: "name email studentId" }]));
});

// A student sees only their own results
export const getMyResults = asyncHandler(async (req, res) => {
  res.json(await Result.find({ student: req.user._id }).populate("exam", "title subject examDate").sort({ submittedAt: -1 }));
});

// An instructor sees the results of their own exams only
export const getAllResults = asyncHandler(async (req, res) => {
  const exams = await Exam.find({ createdBy: req.user._id }).select("_id");
  res.json(await Result.find({ exam: { $in: exams.map(e => e._id) } }).populate("student", "name email studentId").populate("exam").sort({ submittedAt: -1 }));
});

// Instructor marks one written answer, then the totals, percentage and grade are recalculated
export const gradeWrittenAnswer = asyncHandler(async (req, res) => {
  const { questionId, awardedPoints, feedback = "" } = req.body;
  const result = await Result.findById(req.params.id).populate("exam");
  if (!result || String(result.exam.createdBy) !== String(req.user._id)) throw new AppError("Result not found", 404);
  const question = result.exam.questions.find(q => String(q._id) === String(questionId));
  const answer = result.answers.find(a => String(a.questionId) === String(questionId));
  if (!question || question.type !== "written" || !answer) throw new AppError("Written answer not found", 400);
  if (awardedPoints > question.points) throw new AppError(`Marks cannot exceed ${question.points}`, 400);

  // Save the marks and feedback of this answer
  answer.awardedPoints = awardedPoints;
  answer.isCorrect = awardedPoints === question.points;
  answer.feedback = feedback.trim();
  answer.reviewed = true;                       // Marked as reviewed even when the awarded mark is zero
  // Recalculate the totals; the result becomes graded when no written answer is waiting
  result.score = result.answers.reduce((sum, a) => sum + a.awardedPoints, 0);
  result.correctCount = result.answers.filter(a => a.isCorrect).length;
  result.incorrectCount = result.answers.length - result.correctCount;
  result.pendingManualCount = result.answers.filter(a => a.questionType === "written" && !a.reviewed).length;
  result.status = result.pendingManualCount ? "pending" : "graded";
  result.percentage = Number(((result.score / result.totalMarks) * 100).toFixed(2));
  result.grade = result.status === "graded" ? calculateGrade(result.percentage) : "Pending";
  await result.save();
  res.json(result);
});
