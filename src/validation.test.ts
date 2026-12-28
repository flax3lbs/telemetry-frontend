import { expect, test } from "vitest";
import { validate, type FormValues } from "./validation";

const valid: FormValues = {
  satelliteId: "SAT-001",
  timestamp: "2026-01-31T12:00:00",
  altitude: "550",
  velocity: "7.6",
  status: "healthy",
};

test("turns valid input into an API entry, reading the time as UTC", () => {
  expect(validate({ ...valid, satelliteId: "  SAT-001 " }).entry).toEqual({
    satelliteId: "SAT-001",
    timestamp: "2026-01-31T12:00:00.000Z",
    altitude: 550,
    velocity: 7.6,
    status: "healthy",
  });
});

test.each([
  ["satelliteId", "   "],
  ["satelliteId", "x".repeat(101)],
  ["timestamp", ""],
  ["timestamp", "not a date"],
  ["altitude", ""],
  ["altitude", "0"],
  ["altitude", "-1"],
  ["velocity", "abc"],
  ["velocity", "1e999"],
  ["status", "unknown"],
])("rejects %s = '%s'", (field, value) => {
  const { entry, errors } = validate({ ...valid, [field]: value });
  expect(entry).toBeNull();
  expect(Object.keys(errors!)).toEqual([field]);
});
