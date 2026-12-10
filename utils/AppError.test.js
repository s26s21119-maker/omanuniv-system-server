// Tests for AppError, the error class used by the server to report problems with a status code.
import test from "node:test";
import assert from "node:assert/strict";
import AppError from "./AppError.js";

test("keeps the message that was passed in", () => {
  const err = new AppError("Title is required", 400);
  assert.equal(err.message, "Title is required");
});

test("keeps the status code that was passed in", () => {
  const err = new AppError("Route not found", 404);
  assert.equal(err.statusCode, 404);
});

test("is an Error, so it can be thrown", () => {
  const err = new AppError("Route not found", 404);
  assert.ok(err instanceof Error);
  assert.throws(() => { throw err; }, AppError);
});
