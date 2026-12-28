import type { HealthStatus, NewTelemetry } from "../src/types.ts";

/** Invented readings: minutes ago, satellite, altitude (km), velocity (km/s), status. */
const READINGS: [number, string, number, number, HealthStatus][] = [
  [2, "SAT-001", 550.4, 7.59, "healthy"],
  [5, "SAT-002", 1200, 7.26, "warning"],
  [9, "GEO-007", 35786.2, 3.07, "healthy"],
  [14, "SAT-003", 408.7, 7.67, "critical"],
  [32, "SAT-001", 550.6, 7.59, "healthy"],
  [47, "NAV-010", 20180, 3.87, "healthy"],
  [65, "SAT-002", 1200.3, 7.25, "healthy"],
  [90, "SAT-003", 415.2, 7.66, "warning"],
  [180, "GEO-007", 35785.9, 3.07, "healthy"],
  [1500, "NAV-010", 20179.5, 3.87, "warning"],
  [2900, "SAT-001", 551.1, 7.58, "healthy"],
  [4400, "SAT-003", 419.8, 7.66, "healthy"],
];

/** Timestamps are relative to now, so the sample always looks recent. */
export function sampleData(now = Date.now()): NewTelemetry[] {
  return READINGS.map(([minutesAgo, satelliteId, altitude, velocity, status]) => ({
    satelliteId,
    timestamp: new Date(now - minutesAgo * 60_000).toISOString(),
    altitude,
    velocity,
    status,
  }));
}
