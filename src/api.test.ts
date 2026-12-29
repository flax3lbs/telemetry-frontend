import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { addTelemetry, ApiError, deleteTelemetry, listTelemetry } from "./api";
import { logger } from "./logger";
import type { NewTelemetry } from "./types";

const entry: NewTelemetry = {
  satelliteId: "SAT-001",
  timestamp: "2026-01-31T12:00:00.000Z",
  altitude: 550,
  velocity: 7.6,
  status: "healthy",
};

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock); // test-setup.ts removes it after each test
});

afterEach(() => vi.restoreAllMocks());

/** Makes fetch wait for ever, like a server that never answers, until its signal is aborted. */
function neverAnswer() {
  fetchMock.mockImplementationOnce(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        const signal = init!.signal!;
        signal.addEventListener("abort", () => reject(signal.reason));
      }),
  );
}

/** Waits for a call to fail and returns its error. */
async function failure(call: Promise<unknown>): Promise<ApiError> {
  const error = await call.then(
    () => expect.unreachable("the call should have failed"),
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

test("listTelemetry gets the entries", async () => {
  const stored = [{ ...entry, id: 1 }];
  fetchMock.mockResolvedValueOnce(Response.json(stored));
  expect(await listTelemetry()).toEqual(stored);
  expect(fetchMock.mock.calls[0][0]).toBe("/telemetry");
});

test("addTelemetry posts the entry as JSON and returns the stored one", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ ...entry, id: 7 }, { status: 201 }));
  expect(await addTelemetry(entry)).toEqual({ ...entry, id: 7 });
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/telemetry");
  expect(init).toMatchObject({
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  expect(JSON.parse(String(init!.body))).toEqual(entry);
});

test("deleteTelemetry deletes by ID and accepts an empty response", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  await expect(deleteTelemetry(7)).resolves.toBeUndefined();
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/telemetry/7");
  expect(init).toMatchObject({ method: "DELETE" });
});

test("a 404 keeps the API's own message", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ detail: "Entry 7 not found" }, { status: 404 }));
  const error = await failure(deleteTelemetry(7));
  expect(error).toMatchObject({ message: "Entry 7 not found", status: 404, fields: {} });
});

test("a 422 gives one message per invalid field", async () => {
  const detail = [
    { loc: ["body", "altitude"], msg: "Too low" },
    { loc: ["body", "status"], msg: "Unknown status" },
  ];
  fetchMock.mockResolvedValueOnce(Response.json({ detail }, { status: 422 }));
  const error = await failure(addTelemetry(entry));
  expect(error).toMatchObject({
    message: "The API rejected this entry.",
    status: 422,
    fields: { altitude: "Too low", status: "Unknown status" },
  });
});

test.each([
  ["JSON without a detail", 500, "{}"],
  ["a page that is not JSON", 502, "<h1>Bad Gateway</h1>"],
])("a server error with %s gives a general message and is logged", async (_name, status, body) => {
  const log = vi.spyOn(logger, "error");
  fetchMock.mockResolvedValueOnce(new Response(body, { status }));
  const error = await failure(listTelemetry());
  expect(error).toMatchObject({ message: `The API returned an error (${status}).`, status });
  expect(log).toHaveBeenCalledOnce();
});

test("gives up after 10 seconds without an answer", async () => {
  // AbortSignal.timeout ignores fake timers, so a signal the test controls takes its place.
  const timer = new AbortController();
  const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(timer.signal);
  const log = vi.spyOn(logger, "error");
  neverAnswer();

  const result = failure(listTelemetry(new AbortController().signal));
  const reason = new DOMException("Timed out", "TimeoutError");
  timer.abort(reason);

  expect((await result).message).toContain("Can't reach the dashboard's server");
  expect(timeout).toHaveBeenCalledWith(10_000);
  expect(log).toHaveBeenCalledWith(expect.stringMatching(/^GET \/telemetry failed /), reason);
});

test("a request cancelled by the dashboard is not reported as a failure", async () => {
  const log = vi.spyOn(logger, "error");
  const controller = new AbortController();
  neverAnswer();

  const result = listTelemetry(controller.signal);
  controller.abort();

  // The original error, not an ApiError with a message for the user.
  await expect(result).rejects.toBe(controller.signal.reason);
  expect(log).not.toHaveBeenCalled();
});
