// R-MODE-1–6 and success criterion 2: the app opens in light mode, the toggle in the top bar
// switches to dark mode on every page, and the choice is remembered after a reload.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { search, tableRows } from "./helpers";

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";

function html(page: Page): Locator {
  return page.locator("html");
}

function toggle(page: Page, to: "dark" | "light"): Locator {
  return page.getByRole("banner").getByRole("button", { name: `Switch to ${to} mode` });
}

async function expectMode(page: Page, mode: "light" | "dark"): Promise<void> {
  if (mode === "dark") await expect(html(page)).toHaveAttribute("data-theme", "dark");
  else await expect(html(page)).not.toHaveAttribute("data-theme");
  await expect(page.locator("body")).toHaveCSS("background-color", mode === "dark" ? DARK_PAGE : LIGHT_PAGE);
  await expect(toggle(page, mode === "dark" ? "light" : "dark")).toBeVisible();
}

async function gridStroke(page: Page): Promise<string> {
  // A grid line is zero pixels tall, so Playwright never calls it visible.
  const line = page.locator(".recharts-cartesian-grid-horizontal line").first();
  await expect(line).toBeAttached();
  return line.evaluate((element) => getComputedStyle(element).stroke);
}

test("opens in light mode", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("won-figure")).toContainText("deals won");
  await expectMode(page, "light");
});

test("the toggle is in the top bar on every page", async ({ page }) => {
  for (const path of ["/", "/organizations", "/contacts", "/deals", "/pipeline", "/deals/1", "/no-such-page"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(toggle(page, "dark")).toBeVisible();
  }
});

test("switches to dark mode and remembers it after a reload", async ({ page }) => {
  await page.goto("/");
  await toggle(page, "dark").click();
  await expectMode(page, "dark");

  await page.reload();
  await expect(page.getByTestId("won-figure")).toContainText("deals won");
  await expectMode(page, "dark");
});

test("switches back to light mode and remembers that too", async ({ page }) => {
  await page.goto("/");
  await toggle(page, "dark").click();
  await toggle(page, "light").click();
  await page.reload();
  await expect(page.getByTestId("won-figure")).toContainText("deals won");
  await expectMode(page, "light");
  expect(await page.evaluate(() => localStorage.getItem("accountable.mode"))).toBe("light");
});

test("a saved dark mode applies before any app code runs, so the page never flashes light", async ({ page }) => {
  await page.goto("/");
  await toggle(page, "dark").click();
  // Reload with the app's bundle emptied: only the inline script in index.html can set the mode.
  await page.route("**/assets/*.js", (route) =>
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
  );
  await page.reload();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_PAGE);
  await expect(page.getByRole("banner")).toHaveCount(0);
});

test("switching keeps the page as it was", async ({ page }) => {
  await page.goto("/contacts");
  await search(page, "Search contacts", "a");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText(/^Page 2 of/)).toBeVisible();
  const rowsBefore = await tableRows(page).allTextContents();

  await toggle(page, "dark").click();
  await expectMode(page, "dark");
  await expect(page.getByPlaceholder("Search contacts")).toHaveValue("a");
  await expect(page.getByText(/^Page 2 of/)).toBeVisible();
  expect(await tableRows(page).allTextContents()).toEqual(rowsBefore);
});

test("dialogs, toasts and charts follow the mode", async ({ page }) => {
  await page.goto("/");
  const lightGrid = await gridStroke(page);
  await toggle(page, "dark").click();
  await expectMode(page, "dark");
  expect(await gridStroke(page)).not.toBe(lightGrid);

  await page.getByRole("banner").getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await dialog.getByLabel("Name").fill("Night shift rota");
  await dialog.getByLabel("Value (US$)").fill("12000");
  await dialog.getByRole("button", { name: "Save deal" }).click();
  const toast = page.locator("[data-sonner-toast]", { hasText: "Deal saved" });
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS("background-color", "rgb(0, 0, 0)");
});

test("with storage blocked, the app opens in light mode and the toggle still works", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage is blocked", "SecurityError");
      },
    });
  });
  await page.goto("/");
  await expect(page.getByTestId("won-figure")).toContainText("deals won");
  await expectMode(page, "light");
  await toggle(page, "dark").click();
  await expectMode(page, "dark");
  // The fixture fails the test on any console error.
});
