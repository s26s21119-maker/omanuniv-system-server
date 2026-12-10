import Exam from "../models/Exam.js";
import Result from "../models/Result.js";
import Attempt from "../models/Attempt.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { calculateResult } from "../utils/grading.js";
import { distanceMeters, formatMeters, isValidCoordinate } from "../utils/geo.js";

const GRACE_MS = 30 * 1000;   // Short grace period for network delay when submitting

// Exam availability according to the current time
export function availabilityOf(exam, now = new Date()) {
  if (now < exam.examDate) return "upcoming";
  if (now > exam.closeDate) return "closed";
  return "open";
}

// Stable shuffle per attempt (same order if the student reloads the page)
function seededShuffle(list, seedText) {
  let h = 1779033703;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
  const rand = () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy;
}

// Correct answers and model answers are never sent to the student
function studentSafeExam(exam, seed) {
  const item = exam.toObject();
  let questions = item.questions.map(({ correctAnswer, sampleAnswer, ...q }) => q);
  if (item.shuffleQuestions) questions = seededShuffle(questions, `${seed}`);
  return { ...item, questions };
}

// Exam list item without the questions (lighter and safer)
function listItem(exam, extra = {}) {
  const { questions, ...rest } = exam.toObject();
  return { ...rest, questionCount: questions.length, availability: availabilityOf(exam), ...extra };
}

// List exams. Students see published exams (with their completed flag); instructors see their own exams (with the number of submissions).
export const getExams = asyncHandler(async (req, res) => {
  // Instructors only see their own exams, students only see published ones
  const isInstructor = req.user.role === "instructor";
  const exams = await Exam.find(isInstructor ? { createdBy: req.user._id } : { published: true }).populate("createdBy", "name").sort({ examDate: 1 });
  if (isInstructor) {
    // Count the submissions of each exam in one database query
    const counts = await Result.aggregate([{ $match: { exam: { $in: exams.map(e => e._id) } } }, { $group: { _id: "$exam", total: { $sum: 1 } } }]);
    const map = new Map(counts.map(c => [String(c._id), c.total]));
    return res.json(exams.map(e => listItem(e, { submissionCount: map.get(String(e._id)) || 0 })));
  }
  // Mark the exams this student has already submitted
  const done = new Set((await Result.find({ student: req.user._id }).select("exam")).map(r => String(r.exam)));
  res.json(exams.map(e => listItem(e, { completed: done.has(String(e._id)) })));
});

// Instructor only: returns the complete exam for editing
export const getExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findById(req.params.id);
  if (!exam) throw new AppError("Exam not found", 404);
  if (String(exam.createdBy) !== String(req.user._id)) throw new AppError("You cannot view this exam", 403);
  const submissionCount = await Result.countDocuments({ exam: exam._id });
  res.json({ ...exam.toObject(), submissionCount });
});

// Create an exam. The data was already validated by validateExamPayload; the model adds the total marks.
export const createExam = asyncHandler(async (req, res) => {
  const exam = await Exam.create({ ...pickExamFields(req.body), createdBy: req.user._id });
  res.status(201).json(exam);
});

// Only these fields are copied from the request, so nothing unexpected can be saved
const FIELDS = ["title", "subject", "description", "examType", "examDate", "closeDate", "duration", "published", "shuffleQuestions", "questions",
  "locationRequired", "venueName", "venueLatitude", "venueLongitude", "venueRadius"];
const pickExamFields = body => Object.fromEntries(FIELDS.filter(k => body[k] !== undefined).map(k => [k, body[k]]));

// Update an exam owned by the signed-in instructor
export const updateExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
  if (!exam) throw new AppError("Exam not found", 404);
  // Count the submissions to decide whether the questions are still editable
  const submissions = await Result.countDocuments({ exam: exam._id });
  // Once submissions exist, the questions and type cannot change, so results stay valid
  if (submissions > 0) {
    const sameQuestions = JSON.stringify(req.body.questions.map(q => [q._id, q.text, q.points, q.correctAnswer, q.options])) ===
      JSON.stringify(exam.questions.map(q => [String(q._id), q.text, q.points, q.correctAnswer, [...q.options]]));
    if (!sameQuestions || req.body.examType !== exam.examType) throw new AppError("This exam already has submissions, so its questions and type cannot be changed", 409);
  }
  // The opening time cannot be moved into the past
  if (new Date(req.body.examDate).getTime() !== exam.examDate.getTime() && new Date(req.body.examDate).getTime() < Date.now() - 60000) throw new AppError("examDate must be in the future", 400);
  // Copy the new values and save (the model validates and recalculates the total marks again)
  Object.assign(exam, pickExamFields(req.body));
  await exam.save();
  res.json(exam);
});

// Delete the exam together with its results and attempts, so no orphan data stays in the database
export const deleteExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
  if (!exam) throw new AppError("Exam not found", 404);
  await Result.deleteMany({ exam: exam._id });
  await Attempt.deleteMany({ exam: exam._id });
  await Exam.deleteOne({ _id: exam._id });
  res.json({ message: "Exam, attempts and related results deleted" });
});

// Student starts the exam: the server records the start time and checks the time window
// Location rule: for a location-based exam the student must send their position and be inside the venue circle.
// The distance is calculated here on the server (Haversine), never trusted from the browser.
function checkVenue(exam, location) {
  if (!exam.locationRequired) return null;
  const { latitude, longitude, accuracy } = location || {};
  if (!isValidCoordinate(latitude, longitude)) throw new AppError("This exam must be taken at the exam venue. Share your location to continue.", 400);
  const distance = Math.round(distanceMeters(latitude, longitude, exam.venueLatitude, exam.venueLongitude));
  if (distance > exam.venueRadius) {
    throw new AppError(`You are ${formatMeters(distance)} from "${exam.venueName}". Move within ${exam.venueRadius} m of the venue to start the exam.`, 403);
  }
  return { latitude, longitude, accuracy: Number.isFinite(accuracy) ? accuracy : 0, distanceMeters: distance, withinVenue: true };
}

// Start the exam. Steps: exam exists -> not submitted yet -> time window is open -> venue check -> create or resume the attempt.
export const startExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, published: true });
  if (!exam) throw new AppError("Exam not found or not published", 404);
  if (await Result.exists({ student: req.user._id, exam: exam._id })) throw new AppError("You have already submitted this exam", 409);
  const now = new Date();
  const state = availabilityOf(exam, now);
  // The exam is not open yet
  if (state === "upcoming") throw new AppError(`This exam opens on ${exam.examDate.toISOString()}`, 403);

  let attempt = await Attempt.findOne({ student: req.user._id, exam: exam._id });
  if (attempt && now.getTime() > attempt.expiresAt.getTime() + GRACE_MS) {
    // Time ended without a submission: record the attempt automatically with no answers
    await Result.create({ student: req.user._id, exam: exam._id, ...calculateResult(exam, []) });
    attempt.submitted = true; await attempt.save();
    throw new AppError("Your time for this exam has ended. The attempt was recorded without answers.", 409);
  }

  // Location-based exam: the student must be inside the venue every time the exam is opened
  const location = checkVenue(exam, req.body?.location);

  // Reuse the existing attempt (refresh or reconnect) or create a new one that ends after the exam duration
  if (!attempt) {
    if (state === "closed") throw new AppError("This exam is closed", 403);
    try {
      attempt = await Attempt.create({ exam: exam._id, student: req.user._id, startedAt: now, expiresAt: new Date(now.getTime() + exam.duration * 60000), ...(location ? { location } : {}) });
    } catch (err) {
      // Two simultaneous requests: the second one reuses the attempt created by the first
      if (err.code !== 11000) throw err;
      attempt = await Attempt.findOne({ student: req.user._id, exam: exam._id });
    }
  } else if (location) {
    attempt.location = location; await attempt.save();
  }
  // Send the exam without answers, plus the server times so the browser can show the countdown
  res.json({ exam: studentSafeExam(exam, attempt._id), startedAt: attempt.startedAt, expiresAt: attempt.expiresAt, serverNow: new Date() });
});
