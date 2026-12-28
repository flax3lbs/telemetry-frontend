import { expect, test } from "vitest";
import type { NewTelemetry, Telemetry } from "../src/types";
import { createMockApi } from "./api";
import { sampleData } from "./sample-data";

const entry: NewTelemetry = {
  satelliteId: "SAT-001",
  timestamp: "2026-01-01T00:00:00Z",
  altitude: 550,
  velocity: 7.6,
  status: "healthy",
};

test("GET returns entries newest first and applies both filters", () => {
  const handle = createMockApi([
    entry,
    { ...entry, timestamp: "2026-01-02T00:00:00Z", status: "critical" },
    { ...entry, satelliteId: "SAT-002" },
  ]);
  const ids = (path: string) => (handle("GET", path).body as Telemetry[]).map(({ id }) => id);
  expect(ids("/telemetry")).toEqual([2, 3, 1]);
  expect(ids("/telemetry?satelliteId=SAT-001&status=healthy")).toEqual([1]);
});

test("POST stores a valid entry and returns it with an ID", () => {
  const handle = createMockApi();
  expect(handle("POST", "/telemetry", JSON.stringify(entry))).toEqual({
    status: 201,
    body: { ...entry, id: 1 },
  });
  expect(handle("GET", "/telemetry").body).toHaveLength(1);
});

test.each([
  ["satelliteId", " "],
  ["timestamp", "yesterday"],
  ["altitude", 0],
  ["velocity", "7.6"],
  ["status", "unknown"],
])("POST rejects %s = %j and names the field", (field, value) => {
  const handle = createMockApi();
  const response = handle("POST", "/telemetry", JSON.stringify({ ...entry, [field]: value }));
  expect(response).toMatchObject({ status: 422, body: { detail: [{ loc: ["body", field] }] } });
  expect(handle("GET", "/telemetry").body).toEqual([]);
});

test("POST rejects a body that is not JSON", () => {
  expect(createMockApi()("POST", "/telemetry", "{").status).toBe(422);
});

test("DELETE removes an entry, and answers 404 once it is gone", () => {
  const handle = createMockApi([entry]);
  expect(handle("DELETE", "/telemetry/1")).toEqual({ status: 204 });
  expect(handle("DELETE", "/telemetry/1").status).toBe(404);
});

test("the mock accepts every sample entry", () => {
  const handle = createMockApi();
  for (const sample of sampleData()) {
    expect(handle("POST", "/telemetry", JSON.stringify(sample)).status).toBe(201);
  }
});
