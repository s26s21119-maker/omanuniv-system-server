import AppError from "../utils/AppError.js";

export const EXAM_TYPES = ["mcq", "written", "mixed"];
// True when the value can be read as a real date
const isValidDate = v => v !== undefined && v !== null && v !== "" && !Number.isNaN(new Date(v).getTime());

// Full check of the exam data before any processing. All failures are collected into one message.
// isUpdate=true: the opening time is not required to be in the future here (the controller compares it with the old value).
export function validateExamPayload({ isUpdate = false } = {}) {
  return (req, _res, next) => {
    const b = req.body && typeof req.body === "object" ? req.body : {};
    const f = [];

    // Basic fields
    if (typeof b.title !== "string" || b.title.trim().length < 3 || b.title.length > 120) f.push("title must be 3 to 120 characters");
    if (typeof b.subject !== "string" || b.subject.trim().length < 2 || b.subject.length > 80) f.push("subject must be 2 to 80 characters");
    if (b.description !== undefined && (typeof b.description !== "string" || b.description.length > 1000)) f.push("description must be at most 1000 characters");
    if (!EXAM_TYPES.includes(b.examType)) f.push("examType must be one of: mcq, written, mixed");
    if (!Number.isInteger(b.duration) || b.duration < 5 || b.duration > 300) f.push("duration must be a whole number from 5 to 300 minutes");
    if (b.published !== undefined && typeof b.published !== "boolean") f.push("published must be true or false");
    if (b.shuffleQuestions !== undefined && typeof b.shuffleQuestions !== "boolean") f.push("shuffleQuestions must be true or false");

    // Dates: opening in the future (on create) and closing late enough to fit the exam duration
    if (!isValidDate(b.examDate)) f.push("examDate is required and must be a valid date");
    else if (!isUpdate && new Date(b.examDate).getTime() < Date.now() - 60000) f.push("examDate must be in the future");
    if (!isValidDate(b.closeDate)) f.push("closeDate is required and must be a valid date");
    else if (isValidDate(b.examDate)) {
      const gap = (new Date(b.closeDate) - new Date(b.examDate)) / 60000;
      if (gap <= 0) f.push("closeDate must be after examDate");
      else if (Number.isInteger(b.duration) && gap < b.duration) f.push("closeDate must leave at least the full exam duration after examDate");
    }

    // Location-based exam: when required, the venue name, coordinates and radius must be valid
    if (b.locationRequired !== undefined && typeof b.locationRequired !== "boolean") f.push("locationRequired must be true or false");
    if (b.locationRequired === true) {
      if (typeof b.venueName !== "string" || b.venueName.trim().length < 2 || b.venueName.length > 80) f.push("venueName must be 2 to 80 characters");
      if (typeof b.venueLatitude !== "number" || !(b.venueLatitude >= -90 && b.venueLatitude <= 90)) f.push("venueLatitude must be a number from -90 to 90");
      if (typeof b.venueLongitude !== "number" || !(b.venueLongitude >= -180 && b.venueLongitude <= 180)) f.push("venueLongitude must be a number from -180 to 180");
      if (!Number.isInteger(b.venueRadius) || b.venueRadius < 20 || b.venueRadius > 5000) f.push("venueRadius must be a whole number from 20 to 5000 metres");
    }

    // Questions
    if (!Array.isArray(b.questions) || b.questions.length < 1 || b.questions.length > 100) f.push("an exam needs between 1 and 100 questions");
    else {
      const types = new Set();
      b.questions.forEach((q, i) => {
        const n = `Question ${i + 1}`;
        if (!q || typeof q !== "object") { f.push(`${n} is invalid`); return; }
        types.add(q.type);
        if (!["mcq", "written"].includes(q.type)) f.push(`${n}: type must be mcq or written`);
        if (typeof q.text !== "string" || q.text.trim().length < 5 || q.text.length > 1000) f.push(`${n}: text must be 5 to 1000 characters`);
        if (!Number.isInteger(q.points) || q.points < 1 || q.points > 100) f.push(`${n}: marks must be a whole number from 1 to 100`);
        if (q.type === "mcq") {
          const opts = Array.isArray(q.options) ? q.options : [];
          if (opts.length < 2 || opts.length > 6 || opts.some(o => typeof o !== "string" || !o.trim() || o.length > 200)) f.push(`${n}: needs 2 to 6 completed options`);
          else if (new Set(opts.map(o => o.trim().toLowerCase())).size !== opts.length) f.push(`${n}: options must be different from each other`);
          if (!Number.isInteger(q.correctAnswer) || q.correctAnswer < 0 || q.correctAnswer >= opts.length) f.push(`${n}: select a valid correct answer`);
        } else if (q.type === "written") {
          if (typeof q.sampleAnswer !== "string" || q.sampleAnswer.trim().length < 3 || q.sampleAnswer.length > 2000) f.push(`${n}: add a model answer (3 to 2000 characters)`);
        }
      });
      // The question types must match the selected examination type (mixed needs both MCQ and written)
      if (EXAM_TYPES.includes(b.examType)) {
        if (b.examType === "mixed" ? !(types.has("mcq") && types.has("written")) : types.size !== 1 || !types.has(b.examType)) f.push("question types must match the selected examination type");
      }
    }

    if (f.length) return next(new AppError(f.join("; "), 400));
    return next();
  };
}
