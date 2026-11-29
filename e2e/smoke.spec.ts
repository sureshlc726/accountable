// Success criterion 1: Accountable opens on the dashboard, with sample data on every screen.
import { expect, test } from "./fixtures";

test("lands on the dashboard, with sample data on every screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(page.getByText("Friday 27 November 2026")).toBeVisible();
  await expect(page.getByTestId("won-figure")).toContainText("deals won");
  await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveAttribute("aria-current", "page");

  const sections: [string, RegExp | string][] = [
    ["Organizations", "Showing 1–25 of 40"],
    ["Contacts", "Showing 1–25 of 150"],
    ["Deals", "Showing 1–25 of 120"],
    ["Pipeline", /Open deals/],
  ];
  for (const [section, sign] of sections) {
    await page.getByRole("link", { name: section, exact: true }).click();
    await expect(page.getByRole("heading", { name: section, level: 1 })).toBeVisible();
    await expect(page.getByText(sign).first()).toBeVisible();
  }
  await expect(page.locator("[data-deal-id]")).not.toHaveCount(0);
});

test("the top bar fits on one line from 1280px wide, with no sideways scroll", async ({ page }) => {
  for (const width of [1280, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const account = page.getByRole("button", { name: /^Your account/ });
    await expect(account).toBeVisible();
    const bar = await page.getByRole("banner").boundingBox();
    const button = await account.boundingBox();
    expect(button!.x + button!.width, `initials inside the bar at ${width}px`).toBeLessThanOrEqual(bar!.x + bar!.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `no sideways scroll at ${width}px`).toBe(
      width,
    );
  }
});
