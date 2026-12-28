import { afterEach, expect, test, vi } from "vitest";
import { deleteTelemetry, listTelemetry } from "./api";
import { createLogger, logger } from "./logger";

afterEach(() => vi.restoreAllMocks());

test("writes messages at or above the chosen level", () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const log = createLogger("warn");
  log.info("hidden");
  log.warn("shown", 1);
  expect(info).not.toHaveBeenCalled();
  expect(warn).toHaveBeenCalledWith("[telemetry]", "shown", 1);
});

test("logs each API request at a level that matches its result", async () => {
  const info = vi.spyOn(logger, "info");
  const warn = vi.spyOn(logger, "warn");
  const error = vi.spyOn(logger, "error");
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);

  fetchMock.mockResolvedValueOnce(Response.json([]));
  await listTelemetry();
  expect(info).toHaveBeenCalledWith(expect.stringMatching(/^GET \/telemetry 200 \(\d+ ms\)$/));

  fetchMock.mockResolvedValueOnce(Response.json({ detail: "Not found" }, { status: 404 }));
  await expect(deleteTelemetry(7)).rejects.toThrow("Not found");
  expect(warn).toHaveBeenCalledWith(
    expect.stringMatching(/^DELETE \/telemetry\/7 404 /),
    "Not found",
    {},
  );

  const failure = new TypeError("Failed to fetch");
  fetchMock.mockRejectedValueOnce(failure);
  await expect(listTelemetry()).rejects.toThrow("Can't reach");
  expect(error).toHaveBeenCalledWith(expect.stringMatching(/^GET \/telemetry failed /), failure);
});
