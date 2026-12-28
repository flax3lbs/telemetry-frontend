import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createMockApi } from "../mock/api";
import { App } from "./App";

const fetchMock = vi.fn<typeof fetch>();

const json = (body: unknown, status = 200) => Response.json(body, { status });
const unreachable = () => Promise.reject(new TypeError("Failed to fetch"));

beforeEach(() => {
  // The same mock API that `npm run start:mock` uses. IDs are given in this order, from 1.
  const handle = createMockApi([
    { satelliteId: "SAT-001", timestamp: "2026-01-01T00:00:00Z", altitude: 550, velocity: 7.6, status: "healthy" },
    { satelliteId: "SAT-002", timestamp: "2026-01-03T00:00:00Z", altitude: 35786, velocity: 3.07, status: "critical" },
    { satelliteId: "GEO-010", timestamp: "2026-01-02T00:00:00Z", altitude: 1200, velocity: 7.2, status: "warning" },
  ]);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url, init) => {
    const { status, body } = handle(init?.method ?? "GET", String(url), init?.body?.toString());
    return body === undefined ? new Response(null, { status }) : json(body, status);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

/** Satellite IDs in the order the table shows them. */
const shownIds = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

async function renderLoaded() {
  render(<App />);
  await screen.findByRole("table");
  return userEvent.setup();
}

const callsWith = (method: string) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === method);

test("shows a loading message, then the entries with the newest first", async () => {
  render(<App />);
  expect(screen.getByText("Loading telemetry…")).toBeInTheDocument();
  await screen.findByRole("table");
  expect(screen.queryByText("Loading telemetry…")).not.toBeInTheDocument();
  expect(shownIds()).toEqual(["SAT-002", "GEO-010", "SAT-001"]);
  expect(screen.getByText("2026-01-03 00:00:00")).toBeInTheDocument();
  expect(screen.getByText("35,786")).toBeInTheDocument();
});

test("filters by satellite ID and health status together", async () => {
  const user = await renderLoaded();
  await user.type(screen.getByLabelText("Filter by satellite ID"), "sat");
  expect(shownIds()).toEqual(["SAT-002", "SAT-001"]);
  await user.selectOptions(screen.getByLabelText("Filter by health status"), "healthy");
  expect(shownIds()).toEqual(["SAT-001"]);
  await user.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(shownIds()).toHaveLength(3);
});

test("sorts by a column and reverses on the second click", async () => {
  const user = await renderLoaded();
  const altitude = screen.getByRole("button", { name: /^Altitude/ });
  await user.click(altitude);
  expect(shownIds()).toEqual(["SAT-002", "GEO-010", "SAT-001"]);
  await user.click(altitude);
  expect(shownIds()).toEqual(["SAT-001", "GEO-010", "SAT-002"]);
  expect(altitude.closest("th")).toHaveAttribute("aria-sort", "ascending");
});

test("does not send an invalid entry", async () => {
  const user = await renderLoaded();
  await user.type(screen.getByLabelText("Altitude (km)"), "-5");
  await user.click(submitButton());
  expect(screen.getByText("Enter a satellite ID.")).toBeInTheDocument();
  expect(screen.getAllByText("Enter a number greater than 0.")).toHaveLength(2);
  expect(screen.getByLabelText("Satellite ID")).toHaveFocus();
  expect(callsWith("POST")).toHaveLength(0);
});

test("adds a valid entry and shows it in the table", async () => {
  const user = await renderLoaded();
  await fillForm(user);
  await user.click(submitButton());
  expect(await screen.findByText("Added NEW-1.")).toBeInTheDocument();
  expect(shownIds()).toContain("NEW-1");
  expect(JSON.parse(String(callsWith("POST")[0][1]!.body))).toMatchObject({
    satelliteId: "NEW-1",
    altitude: 600,
    velocity: 7.5,
    status: "healthy",
  });
  expect(screen.getByLabelText("Satellite ID")).toHaveValue("");
});

test("shows the API's own validation errors next to the field and keeps the input", async () => {
  const user = await renderLoaded();
  fetchMock.mockResolvedValueOnce(
    json({ detail: [{ loc: ["body", "altitude"], msg: "Altitude is too high" }] }, 422),
  );
  await fillForm(user);
  await user.click(submitButton());
  expect(await screen.findByText("Altitude is too high")).toBeInTheDocument();
  expect(screen.getByLabelText("Altitude (km)")).toHaveValue(600);
});

test("deletes an entry only after confirmation", async () => {
  const user = await renderLoaded();
  await user.click(screen.getByRole("button", { name: /^Delete SAT-002/ }));
  expect(callsWith("DELETE")).toHaveLength(0);
  await user.click(screen.getByRole("button", { name: "Confirm" }));
  expect(await screen.findByText("Deleted SAT-002.")).toBeInTheDocument();
  expect(shownIds()).toEqual(["GEO-010", "SAT-001"]);
  expect(String(callsWith("DELETE")[0][0])).toMatch(/\/telemetry\/2$/);
});

test("keeps the entry and explains when a delete fails", async () => {
  const user = await renderLoaded();
  await user.click(screen.getByRole("button", { name: /^Delete SAT-002/ }));
  fetchMock.mockImplementationOnce(unreachable);
  await user.click(screen.getByRole("button", { name: "Confirm" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("SAT-002 was not deleted.");
  expect(shownIds()).toHaveLength(3);
});

test("says when the server is unreachable and recovers on retry", async () => {
  fetchMock.mockImplementationOnce(unreachable);
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the dashboard's server");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("table");
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
});

test("switches to dark mode and back, and remembers the choice", async () => {
  const user = await renderLoaded();
  await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem("theme")).toBe("dark");
  await user.click(screen.getByRole("button", { name: "Switch to light mode" }));
  expect(document.documentElement).toHaveAttribute("data-theme", "light");
  expect(localStorage.getItem("theme")).toBe("light");
});

function submitButton() {
  const form = screen.getByLabelText("Satellite ID").closest("form")!;
  return within(form).getByRole("button", { name: "Add entry" });
}

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Satellite ID"), "NEW-1");
  await user.type(screen.getByLabelText("Altitude (km)"), "600");
  await user.type(screen.getByLabelText("Velocity (km/s)"), "7.5");
}
