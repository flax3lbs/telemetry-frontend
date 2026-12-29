import { expect, test, type Page } from "@playwright/test";

/**
 * The main things a person does with the dashboard, in a real browser.
 * All tests share one mock API, so a test that adds an entry uses its own satellite ID.
 */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

/** Entry rows, without the heading row. */
const rows = (page: Page) => page.getByRole("row").filter({ has: page.getByRole("cell") });

/** The form is always open on wide screens, and behind a button on narrow ones. */
async function openForm(page: Page) {
  const form = page.locator("form");
  if (!(await form.isVisible())) await page.getByRole("button", { name: "Add entry" }).click();
  return form;
}

test("shows entries, filters them and fits the screen", async ({ page }) => {
  // mock/sample-data.ts has three SAT-001 entries, and one critical entry, from SAT-003.
  await expect(rows(page).filter({ hasText: "SAT-001" })).toHaveCount(3);

  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, "the page should not scroll sideways").toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );

  await page.getByLabel("Filter by satellite ID").fill("sat");
  await page.getByLabel("Filter by health status").selectOption("critical");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("SAT-003");
});

test("adds an entry, then deletes it", async ({ page }, testInfo) => {
  const id = `TEST-${testInfo.project.name}`;
  const row = rows(page).filter({ hasText: id });
  const form = await openForm(page);
  await form.getByLabel("Satellite ID").fill(id);
  await form.getByLabel("Altitude (km)").fill("600");
  await form.getByLabel("Velocity (km/s)").fill("7.5");
  await form.getByLabel("Health status").selectOption("warning");
  await form.getByRole("button", { name: "Add entry" }).click();
  await expect(row).toContainText("Warning");

  await page.reload(); // the entry is still there, so it was really saved
  await row.getByRole("button", { name: "Delete" }).click();
  await row.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText(`Deleted ${id}.`)).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("explains what is wrong with an invalid entry", async ({ page }) => {
  const form = await openForm(page);
  await form.getByLabel("Altitude (km)").fill("-5");
  await form.getByRole("button", { name: "Add entry" }).click();
  await expect(form.getByText("Enter a satellite ID.")).toBeVisible();
  await expect(form.getByText("Enter a number greater than 0.")).toHaveCount(2);
});

test("keeps dark mode after a reload", async ({ page }) => {
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  // The dark value of --page in styles.css, #0d1420.
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(13, 20, 32)");
});

test("shows an error when the API can't be reached, and recovers", async ({ page }) => {
  await page.route("**/telemetry", (route) => route.abort());
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Can't reach");

  await page.unroute("**/telemetry");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(rows(page).first()).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
