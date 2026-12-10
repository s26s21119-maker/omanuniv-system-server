import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Checks the login token sent in the Authorization header ("Bearer <token>")
// and loads the signed-in user into req.user (without the password).
export async function protect(req, res, next) {
  try {
    const token = req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.split(" ")[1] : null;
    if (!token) return res.status(401).json({ message: "Not authorized. Please sign in." });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);   // throws if the token is invalid or expired
    req.user = await User.findById(decoded.id).select("-password");
    if (!req.user) return res.status(401).json({ message: "User account not found" });
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

// Role guard: only instructors may continue
export function instructorOnly(req, res, next) {
  if (req.user?.role !== "instructor") return res.status(403).json({ message: "Instructor access required" });
  next();
}

// Role guard: only students may continue
export function studentOnly(req, res, next) {
  if (req.user?.role !== "student") return res.status(403).json({ message: "Student access required" });
  next();
}
