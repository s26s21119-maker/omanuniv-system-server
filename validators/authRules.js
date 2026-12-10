const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME = /^[\p{L}][\p{L} .'-]*$/u;            // letters, spaces, dot, apostrophe and hyphen only
const STUDENT_ID = /^\d{2}[A-Za-z]\d{5}$/;        // example: 26S21119
const isStudent = body => body.role !== "instructor";

// Register: required name, email, strong password; student ID required for students
export const REGISTER_RULES = [
  { field: "name", required: true, type: "string", minLength: 2, maxLength: 80, pattern: NAME, patternMessage: "name must contain letters only" },
  { field: "email", required: true, type: "string", maxLength: 120, pattern: EMAIL, patternMessage: "email must be a valid email address" },
  { field: "password", required: true, type: "string", minLength: 8, maxLength: 100,
    custom: v => (/[A-Za-z]/.test(v) && /\d/.test(v) ? null : "password must contain at least one letter and one number") },
  { field: "role", required: false, type: "string", oneOf: ["student", "instructor"] },
  { field: "studentId", type: "string", requiredWhen: isStudent, pattern: STUDENT_ID, patternMessage: "studentId must look like 26S21119" }
];

// Login: email and password are required
export const LOGIN_RULES = [
  { field: "email", required: true, type: "string", pattern: EMAIL, patternMessage: "email must be a valid email address" },
  { field: "password", required: true, type: "string" },
  { field: "role", required: false, type: "string", oneOf: ["student", "instructor"] }
];

// Location: valid latitude (-90 to 90) and longitude (-180 to 180)
export const LOCATION_RULES = [
  { field: "latitude", required: true, type: "number", min: -90, max: 90 },
  { field: "longitude", required: true, type: "number", min: -180, max: 180 },
  { field: "accuracy", required: false, type: "number", min: 0 }
];

// Marking a written answer: valid question id and marks between 0 and 100 (the exact maximum is checked in the controller)
export const GRADE_RULES = [
  { field: "questionId", required: true, type: "string", pattern: /^[a-fA-F0-9]{24}$/, patternMessage: "questionId is not valid" },
  { field: "awardedPoints", required: true, type: "number", min: 0, max: 100 },
  { field: "feedback", required: false, type: "string", maxLength: 1000 }
];
