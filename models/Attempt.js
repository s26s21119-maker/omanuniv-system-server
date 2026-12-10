import mongoose from "mongoose";

// Student attempt: the server stores the start and end time so it can verify the timer
const attemptSchema = new mongoose.Schema({
  exam: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  startedAt: { type: Date, required: true, default: Date.now },
  expiresAt: { type: Date, required: true },
  submitted: { type: Boolean, default: false },
  // Location the student shared when starting (only for location-based exams)
  location: {
    latitude: { type: Number },
    longitude: { type: Number },
    accuracy: { type: Number },
    distanceMeters: { type: Number },     // distance from the exam venue, calculated by the server
    withinVenue: { type: Boolean }
  }
}, { timestamps: true });

attemptSchema.index({ exam: 1, student: 1 }, { unique: true });
export default mongoose.model("Attempt", attemptSchema);
