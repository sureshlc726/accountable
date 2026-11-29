// R-MODE-1–6 and success criterion 5: the theme is Light, Dark or System, chosen in the menu
// under the person's initials on every page. System follows the device. The choice is
// remembered in this browser, even after signing out.
import type { Locator, Page } from "@playwright/test";
import { expect, PEOPLE, signInOnScreen, test } from "./fixtures";
import { search, tableRows } from "./helpers";

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const BLACK_PANEL = "rgb(0, 0, 0)";

function html(page: Page): Locator {
  return page.locator("html");
}

function accountButton(page: Page): Locator {
  return page.getByRole("banner").getByRole("button", { name: /^Your account/ });
}

/** Picks a theme in the menu, then closes the menu. */
async function chooseTheme(page: Page, theme: "Light" | "Dark" | "System"): Promise<void> {
  await accountButton(page).click();
  await page.getByRole("menuitemradio", { name: theme }).click();
  await page.keyboard.press("Escape");
}

async function expectMode(page: Page, mode: "light" | "dark"): Promise<void> {
  if (mode === "dark") await expect(html(page)).toHaveAttribute("data-theme", "dark");
  else await expect(html(page)).not.toHaveAttribute("data-theme");
  await expect(page.locator("body")).toHaveCSS("background-color", mode === "dark" ? DARK_PAGE : LIGHT_PAGE);
}

async function gridStroke(page: Page): Promise<string> {
  // A grid line is zero pixels tall, so Playwright never calls it visible.
  const line = page.locator(".recharts-cartesian-grid-horizontal line").first();
  await expect(line).toBeAttached();
  return line.evaluate((element) => getComputedStyle(element).stroke);
}

async function dashboardLoaded(page: Page): Promise<void> {
  await expect(page.getByTestId("won-figure")).toContainText("deals won");
}

test("with nothing saved, it follows the device, and switches when the device does", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await dashboardLoaded(page);
  await expectMode(page, "light");

  await page.emulateMedia({ colorScheme: "dark" });
  await expectMode(page, "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expectMode(page, "light");

  await accountButton(page).click();
  await expect(page.getByRole("menuitemradio", { name: "System" })).toHaveAttribute("aria-checked", "true");
});

test("the menu is in the top bar on every page", async ({ page }) => {
  for (const path of ["/", "/organizations", "/contacts", "/deals", "/pipeline", "/deals/1", "/no-such-page"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(accountButton(page)).toHaveText(PEOPLE.ana.initials);
  }
});

test("Dark switches to dark mode, and stays after a reload and after signing out", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  await expectMode(page, "dark");

  await page.reload();
  await dashboardLoaded(page);
  await expectMode(page, "dark");

  await accountButton(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expectMode(page, "dark");
  await expect(page.locator("form")).toHaveCSS("background-color", BLACK_PANEL);
});

test("Light is remembered too, whatever the device", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await chooseTheme(page, "Light");
  await page.reload();
  await dashboardLoaded(page);
  await expectMode(page, "light");
  expect(await page.evaluate(() => localStorage.getItem("accountable.mode"))).toBe("light");
});

test("a saved dark mode applies before any app code runs, so the page never flashes light", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  // Reload with the app's bundle emptied: only the inline script in index.html can set the mode.
  await page.route("**/assets/*.js", (route) =>
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
  );
  await page.reload();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_PAGE);
  await expect(page.getByRole("banner")).toHaveCount(0);
});

test("changing the theme keeps the page as it was", async ({ page }) => {
  await page.goto("/contacts");
  await search(page, "Search contacts", "a");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText(/^Page 2 of/)).toBeVisible();
  const rowsBefore = await tableRows(page).allTextContents();

  await chooseTheme(page, "Dark");
  await expectMode(page, "dark");
  await expect(page.getByPlaceholder("Search contacts")).toHaveValue("a");
  await expect(page.getByText(/^Page 2 of/)).toBeVisible();
  expect(await tableRows(page).allTextContents()).toEqual(rowsBefore);
});

test("the menu, search results, dialogs, toasts and charts follow the mode", async ({ page }) => {
  await page.goto("/");
  const lightGrid = await gridStroke(page);
  await accountButton(page).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.getByRole("menu")).toHaveCSS("background-color", BLACK_PANEL);
  await page.keyboard.press("Escape");
  await expectMode(page, "dark");
  expect(await gridStroke(page)).not.toBe(lightGrid);

  await page.getByRole("banner").getByPlaceholder("Search").fill("north");
  await expect(page.getByRole("listbox")).toHaveCSS("background-color", BLACK_PANEL);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await page.getByRole("banner").getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCSS("background-color", BLACK_PANEL);
  await dialog.getByLabel("Name").fill("Night shift rota");
  await dialog.getByLabel("Value (US$)").fill("12000");
  await dialog.getByRole("button", { name: "Save deal" }).click();
  const toast = page.locator("[data-sonner-toast]", { hasText: "Deal saved" });
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS("background-color", BLACK_PANEL);
});

test("with storage blocked, the app follows the device and the menu still works", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage is blocked", "SecurityError");
      },
    });
  });
  await page.goto("/");
  await expectMode(page, "dark");
  // With nowhere to keep the session, it's kept in memory: sign in on the screen.
  await signInOnScreen(page, PEOPLE.ana);
  await dashboardLoaded(page);
  await expectMode(page, "dark");
  await chooseTheme(page, "Light");
  await expectMode(page, "light");
  // The fixture fails the test on any console error.
});
