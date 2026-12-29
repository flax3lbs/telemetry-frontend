/**
 * All calls to the telemetry API. Nothing else in the app uses fetch.
 * Paths are relative to the page: the dashboard's server passes them on (see vite.config.ts).
 */

import { mockFetch } from "../mock/browser.ts";
import { IS_DEMO } from "./demo";
import { logger } from "./logger";
import type { NewTelemetry, Telemetry } from "./types";

const TIMEOUT_MS = 10_000;

/** An error whose message can be shown to the user as it is. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    /** Messages for individual form fields, from a 422 response. */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function listTelemetry(signal?: AbortSignal): Promise<Telemetry[]> {
  return (await request("/telemetry", { signal })).json();
}

export async function addTelemetry(entry: NewTelemetry): Promise<Telemetry> {
  const response = await request("/telemetry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry),
  });
  return response.json();
}

export async function deleteTelemetry(id: number): Promise<void> {
  await request(`/telemetry/${id}`, { method: "DELETE" });
}

async function request(path: string, init: RequestInit): Promise<Response> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;

  // The entries themselves are never logged, only what was asked and how it went.
  const name = `${init.method ?? "GET"} ${path}`;
  const start = performance.now();
  const duration = () => `(${Math.round(performance.now() - start)} ms)`;

  let response: Response;
  try {
    response = await (IS_DEMO ? mockFetch : fetch)(path, { ...init, signal });
  } catch (error) {
    if (init.signal?.aborted) throw error; // cancelled by us, so not a failure to report
    logger.error(`${name} failed ${duration()}`, error);
    // Either the request timed out or it failed. Browsers give no reason for a failure, so both
    // get the same message, which names the likely cause. The log keeps the original error.
    throw new ApiError(
      "Can't reach the dashboard's server. Check that it is running and that you are connected.",
    );
  }

  const summary = `${name} ${response.status} ${duration()}`;
  if (!response.ok) {
    const error = await toApiError(response);
    // 4xx means the request was refused. 5xx means the API or the server in front of it broke.
    const log = response.status >= 500 ? logger.error : logger.warn;
    log(summary, error.message, error.fields);
    throw error;
  }
  logger.info(summary);
  return response;
}

/** The API sends `detail` as a string (404) or as a list with one item per invalid field (422). */
async function toApiError(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null);
  const detail: unknown = body?.detail;
  if (typeof detail === "string") return new ApiError(detail, response.status);

  if (Array.isArray(detail)) {
    const fields: Record<string, string> = {};
    for (const { loc, msg } of detail) fields[String(loc.at(-1))] = String(msg);
    return new ApiError("The API rejected this entry.", response.status, fields);
  }
  return new ApiError(`The API returned an error (${response.status}).`, response.status);
}
