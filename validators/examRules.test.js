// Tests for the exam validator: the server must refuse wrong exams before anything is saved.
import test from "node:test";
import assert from "node:assert/strict";
import { validateExamPayload } from "./examRules.js";

const hour = 3600000;
const mcq = i => ({ type: "mcq", text: `MCQ question ${i}`, options: ["a1", "b2", "c3", "d4"], correctAnswer: 1, points: 2 });
const written = i => ({ type: "written", text: `Written question ${i}`, options: [], sampleAnswer: "model answer", points: 5 });
const exam = extra => ({
  title: "Web Quiz", subject: "Full Stack", examType: "mixed", duration: 30,
  examDate: new Date(Date.now() + hour).toISOString(), closeDate: new Date(Date.now() + 48 * hour).toISOString(),
  questions: [mcq(1), written(2)], ...extra
});
function check(body, options) {
  let received = "not called";
  validateExamPayload(options)({ body }, {}, arg => { received = arg; });
  return received;
}

test("accepts a complete valid exam", () => {
  assert.equal(check(exam()), undefined);
});

test("reports all the problems of an empty exam at once", () => {
  const err = check({});
  assert.equal(err.statusCode, 400);
  for (const part of ["title", "subject", "examType", "duration", "examDate", "closeDate", "questions"]) assert.match(err.message, new RegExp(part));
});

test("refuses an opening time in the past when creating, but not when updating", () => {
  const past = new Date(Date.now() - 24 * hour).toISOString();
  assert.match(check(exam({ examDate: past })).message, /examDate must be in the future/);
  assert.equal(check(exam({ examDate: past }), { isUpdate: true }), undefined);
});

test("refuses a closing time that leaves less than the exam duration", () => {
  const err = check(exam({ closeDate: new Date(Date.now() + hour + 10 * 60000).toISOString() }));
  assert.match(err.message, /full exam duration/);
});

test("refuses question types that do not match the examination type", () => {
  assert.match(check(exam({ examType: "mcq" })).message, /types must match/);
  assert.match(check(exam({ questions: [mcq(1), mcq(2)] })).message, /types must match/);
});

test("refuses an MCQ with repeated options or a missing correct answer", () => {
  const bad = { ...mcq(1), options: ["same", "same", "x", "y"], correctAnswer: 9 };
  const err = check(exam({ examType: "mcq", questions: [bad] }));
  assert.match(err.message, /different from each other/);
  assert.match(err.message, /correct answer/);
});

test("requires venue details for a location exam", () => {
  const err = check(exam({ locationRequired: true }));
  assert.match(err.message, /venue/i);
  const ok = check(exam({ locationRequired: true, venueName: "Lab 3", venueLatitude: 23.588, venueLongitude: 58.3829, venueRadius: 300 }));
  assert.equal(ok, undefined);
});
