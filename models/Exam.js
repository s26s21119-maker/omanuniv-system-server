import mongoose from "mongoose";

// A single question inside an exam (MCQ or written)
const questionSchema = new mongoose.Schema({
  type: { type: String, enum: ["mcq", "written"], default: "mcq", required: true },
  text: { type: String, required: true, trim: true, minlength: 5, maxlength: 1000 },
// MCQ options (2 to 6, all filled in); empty for written questions
  options: {
    type: [String],
    default: [],
    validate: {
      validator(values) { return this.type !== "mcq" || (values.length >= 2 && values.length <= 6 && values.every(v => String(v).trim())); },
      message: "MCQ questions need between 2 and 6 non-empty options"
    }
  },
  correctAnswer: { type: Number, min: 0, required: function () { return this.type === "mcq"; } },
  sampleAnswer: { type: String, trim: true, default: "", maxlength: 2000 },
  points: { type: Number, required: true, min: 1, max: 100, default: 1 }
});

// An examination created by an instructor
const examSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  subject: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, default: "", maxlength: 1000 },
  examType: { type: String, enum: ["mcq", "written", "mixed"], default: "mcq", required: true },
  examDate: { type: Date, required: true },          // Time the exam opens
  closeDate: { type: Date, required: true },         // Time the exam closes
  duration: { type: Number, required: true, min: 5, max: 300 },
  // Location-based rule: when locationRequired is true, students can start only inside the venue circle
  locationRequired: { type: Boolean, default: false },
  venueName: { type: String, trim: true, maxlength: 80, required: function () { return this.locationRequired; } },
  venueLatitude: { type: Number, min: -90, max: 90, required: function () { return this.locationRequired; } },
  venueLongitude: { type: Number, min: -180, max: 180, required: function () { return this.locationRequired; } },
  venueRadius: { type: Number, min: 20, max: 5000, default: 500 },      // allowed distance from the venue in metres
  published: { type: Boolean, default: false },
  shuffleQuestions: { type: Boolean, default: false },
  questions: { type: [questionSchema], validate: { validator: v => v.length >= 1 && v.length <= 100, message: "An examination needs between 1 and 100 questions" } },
  totalMarks: { type: Number, required: true, min: 1 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

// Business logic before saving: check that the type matches the questions and calculate the total marks
examSchema.pre("validate", function () {
  if (this.closeDate && this.examDate && this.closeDate <= this.examDate) this.invalidate("closeDate", "Closing time must be after the opening time");
  if (this.questions?.length) {
    const types = new Set(this.questions.map(q => q.type));
    const ok = this.examType === "mixed" ? types.size === 2 : types.size === 1 && types.has(this.examType);
    if (!ok) this.invalidate("examType", "Question types must match the selected examination type");
    this.totalMarks = this.questions.reduce((sum, q) => sum + Number(q.points || 1), 0);
  }
});

export default mongoose.model("Exam", examSchema);
