// Tests for validateBody(rules): it must collect every failure and answer with status 400.
import test from "node:test";
import assert from "node:assert/strict";
import validateBody from "./validateBody.js";
import AppError from "../utils/AppError.js";
import { LOGIN_RULES, REGISTER_RULES } from "../validators/authRules.js";

// Runs the middleware with a fake request and returns what it passed to next()
function run(rules, body) {
  let received = "not called";
  validateBody(rules)({ body }, {}, arg => { received = arg; });
  return received;
}

test("calls next without an argument when the data is valid", () => {
  assert.equal(run(LOGIN_RULES, { email: "ali@omanuniv.edu.om", password: "secret" }), undefined);
});

test("reports every missing field in one AppError with status 400", () => {
  const err = run(LOGIN_RULES, {});
  assert.ok(err instanceof AppError);
  assert.equal(err.statusCode, 400);
  assert.equal(err.message, "email is required; password is required");
});

test("refuses an invalid email and a weak password", () => {
  const err = run(REGISTER_RULES, { name: "Ali Said", email: "not-an-email", password: "abcdefgh", role: "student", studentId: "26S21101" });
  assert.match(err.message, /email must be a valid email address/);
  assert.match(err.message, /password must contain at least one letter and one number/);
});

test("requires a student ID for students but not for instructors", () => {
  const student = run(REGISTER_RULES, { name: "Ali Said", email: "a@b.om", password: "abc12345", role: "student" });
  assert.match(student.message, /studentId is required/);
  const instructor = run(REGISTER_RULES, { name: "Dr Ali", email: "a@b.om", password: "abc12345", role: "instructor" });
  assert.equal(instructor, undefined);
});

test("checks the type of a value", () => {
  const err = run([{ field: "rating", type: "number", min: 1, max: 5 }], { rating: "3" });
  assert.equal(err.message, "rating must be a number");
  assert.equal(run([{ field: "rating", type: "number", min: 1, max: 5 }], { rating: 6 }).message, "rating must be at most 5");
});
