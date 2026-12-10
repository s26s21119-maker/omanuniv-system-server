// Tests for the grading logic: letter grades and the server-side score calculation.
import test from "node:test";
import assert from "node:assert/strict";
import { calculateGrade, calculateResult } from "./grading.js";

// A small exam: two MCQs (2 marks each) and, optionally, one written question (5 marks)
const mcq = (id, correct) => ({ _id: id, type: "mcq", options: ["a", "b", "c", "d"], correctAnswer: correct, points: 2 });
const written = id => ({ _id: id, type: "written", points: 5 });

test("gives the right letter for each percentage", () => {
  assert.deepEqual([95, 90, 85, 75, 65, 59].map(calculateGrade), ["A", "A", "B", "C", "D", "F"]);
});

test("marks MCQ answers immediately and calculates the percentage", () => {
  const exam = { questions: [mcq("q1", 0), mcq("q2", 1)] };
  const result = calculateResult(exam, [{ questionId: "q1", selectedOption: 0 }, { questionId: "q2", selectedOption: 3 }]);
  assert.equal(result.score, 2);
  assert.equal(result.totalMarks, 4);
  assert.equal(result.percentage, 50);
  assert.equal(result.grade, "F");
  assert.equal(result.correctCount, 1);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.status, "graded");
});

test("counts an unanswered MCQ as incorrect", () => {
  const result = calculateResult({ questions: [mcq("q1", 0)] }, []);
  assert.equal(result.score, 0);
  assert.equal(result.incorrectCount, 1);
});

test("keeps the result pending while a written answer waits for the instructor", () => {
  const exam = { questions: [mcq("q1", 0), written("q2")] };
  const result = calculateResult(exam, [{ questionId: "q1", selectedOption: 0 }, { questionId: "q2", writtenAnswer: "My answer" }]);
  assert.equal(result.status, "pending");
  assert.equal(result.grade, "Pending");
  assert.equal(result.pendingManualCount, 1);
  assert.equal(result.score, 2);
});
