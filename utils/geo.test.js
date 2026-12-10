// Tests for the location helpers used to check how far a student is from the exam venue.
import test from "node:test";
import assert from "node:assert/strict";
import { distanceMeters, formatMeters, isValidCoordinate } from "./geo.js";

test("distance between the same point is zero", () => {
  assert.equal(distanceMeters(23.588, 58.3829, 23.588, 58.3829), 0);
});

test("0.01 degree of latitude is about 1.1 km", () => {
  const d = distanceMeters(23.588, 58.3829, 23.598, 58.3829);
  assert.ok(d > 1100 && d < 1125, `unexpected distance ${d}`);
});

test("formats short distances in meters and long ones in kilometers", () => {
  assert.equal(formatMeters(450), "450 m");
  assert.equal(formatMeters(3240), "3.2 km");
});

test("accepts real coordinates and refuses impossible ones", () => {
  assert.equal(isValidCoordinate(23.5, 58.4), true);
  assert.equal(isValidCoordinate(95, 58.4), false);
  assert.equal(isValidCoordinate(23.5, -200), false);
  assert.equal(isValidCoordinate("23.5", 58.4), false);
});
