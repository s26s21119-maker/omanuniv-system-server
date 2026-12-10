import mongoose from "mongoose";

// The result of one student for one exam, including every answer and the marking status.
const resultSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  exam: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", required: true },
  // One entry per question of the exam
  answers: [{
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    selectedOption: { type: Number, default: -1 },                    // MCQ: chosen option index (-1 = not answered)
    writtenAnswer: { type: String, default: "" },                     // written: the student's text
    questionType: { type: String, enum: ["mcq", "written"], default: "mcq" },
    feedback: { type: String, default: "" },                          // instructor comment on a written answer
    reviewed: { type: Boolean, default: false },                      // true once the answer has been marked
    isCorrect: { type: Boolean, required: true },
    awardedPoints: { type: Number, required: true }
  }],
  score: { type: Number, required: true, min: 0 },
  totalMarks: { type: Number, required: true, min: 1 },
  percentage: { type: Number, required: true, min: 0, max: 100 },
  grade: { type: String, required: true },                            // A, B, C, D, F or Pending
  correctCount: { type: Number, required: true },
  incorrectCount: { type: Number, required: true },
  pendingManualCount: { type: Number, default: 0 },                   // written answers still waiting for marking
  status: { type: String, enum: ["pending", "graded"], default: "graded" },
  // Where the student started the exam (copied from the attempt; empty when the exam has no venue)
  location: {
    latitude: { type: Number },
    longitude: { type: Number },
    accuracy: { type: Number },
    distanceMeters: { type: Number },
    withinVenue: { type: Boolean }
  },
  submittedAt: { type: Date, default: Date.now }
}, { timestamps: true });

// A student can have only one result per exam
resultSchema.index({ student: 1, exam: 1 }, { unique: true });
export default mongoose.model("Result", resultSchema);
