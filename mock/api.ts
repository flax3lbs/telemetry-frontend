/**
 * A stand-in for the telemetry API, so the dashboard can run and be tested without the backend.
 * It holds entries in memory and covers only what the dashboard uses, with the real API's paths,
 * status codes and error format. Left out: pagination, GET /telemetry/:id, the 100-character
 * limit on satellite IDs, and the 422 for an unknown status filter.
 */

import { STATUSES, type HealthStatus, type NewTelemetry, type Telemetry } from "../src/types.ts";

export interface MockResponse {
  status: number;
  /** Sent as JSON. Left out when the response has no body. */
  body?: unknown;
}

export function createMockApi(initial: NewTelemetry[] = []) {
  let nextId = 1;
  let entries: Telemetry[] = initial.map((entry) => ({ ...entry, id: nextId++ }));

  /** `path` may include a query string. `body` is the raw request body. */
  return function handle(method: string, path: string, body = ""): MockResponse {
    const { pathname, searchParams } = new URL(path, "http://mock");

    if (pathname === "/telemetry" && method === "GET") {
      const satelliteId = searchParams.get("satelliteId");
      const status = searchParams.get("status");
      const matching = entries.filter(
        (entry) =>
          (satelliteId === null || entry.satelliteId === satelliteId) &&
          (status === null || entry.status === status),
      );
      return { status: 200, body: matching.toSorted(newestFirst) };
    }

    if (pathname === "/telemetry" && method === "POST") {
      const { entry, detail } = parseEntry(body);
      if (!entry) return { status: 422, body: { detail } };
      const created = { ...entry, id: nextId++ };
      entries.push(created);
      return { status: 201, body: created };
    }

    const id = Number(pathname.match(/^\/telemetry\/(\d+)$/)?.[1]);
    if (id && method === "DELETE") {
      if (!entries.some((entry) => entry.id === id)) {
        return { status: 404, body: { detail: `Telemetry entry ${id} not found` } };
      }
      entries = entries.filter((entry) => entry.id !== id);
      return { status: 204 };
    }

    return { status: 404, body: { detail: `The mock API has no ${method} ${pathname}` } };
  };
}

function newestFirst(a: Telemetry, b: Telemetry): number {
  return Date.parse(b.timestamp) - Date.parse(a.timestamp) || b.id - a.id;
}

type Detail = { loc: string[]; msg: string }[];

/** Checks the body itself instead of sharing the form's rules, so it can catch a mistake in them. */
function parseEntry(body: string): { entry?: NewTelemetry; detail?: Detail } {
  let data: Record<string, unknown> | null;
  try {
    data = JSON.parse(body);
  } catch {
    data = null;
  }
  if (typeof data !== "object" || data === null) {
    return { detail: [{ loc: ["body"], msg: "must be a JSON object" }] };
  }

  const { satelliteId, timestamp, altitude, velocity, status } = data;
  const detail: Detail = [];
  const reject = (field: string, msg: string) => detail.push({ loc: ["body", field], msg });

  if (typeof satelliteId !== "string" || !satelliteId.trim()) {
    reject("satelliteId", "must not be empty");
  }
  if (typeof timestamp !== "string" || !timestamp.includes("T") || Number.isNaN(Date.parse(timestamp))) {
    reject("timestamp", "must be a valid ISO 8601 datetime");
  }
  if (typeof altitude !== "number" || altitude <= 0) reject("altitude", "must be greater than 0");
  if (typeof velocity !== "number" || velocity <= 0) reject("velocity", "must be greater than 0");
  if (!STATUSES.includes(status as HealthStatus)) {
    reject("status", `must be one of ${STATUSES.join(", ")}`);
  }

  if (detail.length > 0) return { detail };
  return {
    entry: {
      satelliteId: (satelliteId as string).trim(),
      timestamp: timestamp as string,
      altitude: altitude as number,
      velocity: velocity as number,
      status: status as HealthStatus,
    },
  };
}
