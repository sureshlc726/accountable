// Success criterion 2 (reset): the seed command brings the sample data back, dated
// relative to that day.
import { expect, test } from "./fixtures";
import { type Deal, type Organization, apiGet } from "./helpers";

test("the reset command brings back the sample data", async ({ page, request, reseed }) => {
  await page.goto("/organizations");
  await page.getByPlaceholder("Search organizations").fill("Northwind");
  await page.getByRole("button", { name: "Delete Northwind Ltd" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("No organizations match 'Northwind'")).toBeVisible();
  expect(await apiGet<Organization[]>(request, "/api/organizations")).toHaveLength(39);

  // The same command as `npm run seed`, against this worker's database.
  reseed();
  await page.reload();
  await page.getByPlaceholder("Search organizations").fill("Northwind");
  await expect(page.getByRole("link", { name: "Northwind Ltd" })).toBeVisible();
  expect(await apiGet<Organization[]>(request, "/api/organizations")).toHaveLength(40);

  // Dated relative to the day it ran (27 Nov 2026 in the tests): 8 open deals are late
  // as of that day, and every won deal closed within the last 12 months.
  const deals = await apiGet<Deal[]>(request, "/api/deals");
  expect(deals.filter((d) => d.is_late)).toHaveLength(8);
  const won = deals.filter((d) => d.stage === "won").map((d) => d.close_date!);
  expect(won.every((day) => day >= "2025-12-01" && day <= "2026-11-27")).toBe(true);
});
