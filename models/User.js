import mongoose from "mongoose";

// A person who can sign in: a student or an instructor.
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },   // unique login name
  password: { type: String, required: true, minlength: 8 },                             // stored as a bcrypt hash, never as plain text
  role: { type: String, enum: ["student", "instructor"], default: "student", required: true },
  studentId: { type: String, trim: true, default: "" },
  // Last location shared by the user (location-based service)
  lastLocation: {
    latitude: { type: Number },
    longitude: { type: Number },
    accuracy: { type: Number },
    capturedAt: { type: Date }
  }
}, { timestamps: true });   // adds createdAt and updatedAt automatically

// The student ID is unique (students only)
userSchema.index({ studentId: 1 }, { unique: true, partialFilterExpression: { studentId: { $type: "string", $gt: "" } } });

export default mongoose.model("User", userSchema);
