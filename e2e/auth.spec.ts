// Success criterion 2: signed out, every page shows the sign-in screen and every API
// route refuses; signed in, everything works as before. Sign-in goes to the stand-in.
import { expect, PEOPLE, signInOnScreen, test } from "./fixtures";

test.describe("signed out", () => {
  test.use({ signedOut: true });

  test("every section and an unknown page show the sign-in screen, and the API refuses", async ({
    page,
    playwright,
    baseURL,
  }) => {
    for (const path of ["/", "/organizations", "/contacts/3", "/deals", "/pipeline", "/no-such-page"]) {
      await page.goto(path);
      await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe(path);
    }

    const anonymous = await playwright.request.newContext({ baseURL });
    for (const path of ["/api/organizations", "/api/contacts", "/api/deals", "/api/dashboard", "/api/me"]) {
      const response = await anonymous.get(path);
      expect(response.status(), path).toBe(401);
      expect(await response.json()).toEqual({ detail: "Sign in to continue" });
    }
    expect((await anonymous.get("/api/health")).status()).toBe(200);
    await anonymous.dispose();
  });

  test("empty fields and a wrong password say what went wrong", async ({ page, problems }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Enter your email")).toBeVisible();
    await expect(page.getByText("Enter your password")).toBeVisible();

    await signInOnScreen(page, { ...PEOPLE.ana, password: "not-the-password" });
    await expect(page.getByRole("alert")).toHaveText("That email and password don't match");
    // The browser reports the refused sign-in (400) itself; that one is expected here.
    problems.splice(0, problems.length, ...problems.filter((p) => !p.includes("400")));
  });

  test("signing in shows the page that was asked for, and a reload stays signed in", async ({ page }) => {
    await page.goto("/deals");
    await signInOnScreen(page, PEOPLE.ben);
    await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
    await expect(page.getByText("Showing 1–25 of 120")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
  });
});

test.describe("signed in", () => {
  test("the person's initials are in the top bar", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Your account, Ana Ruiz" })).toHaveText("AR");
  });

  test("signing out shows the sign-in screen, and the back button doesn't bring the data back", async ({
    page,
    openAs,
  }) => {
    // The same person, signed in in another browser, stays signed in (R-AUTH-8).
    const elsewhere = await openAs(PEOPLE.ana);
    await elsewhere.goto("/deals");
    await expect(elsewhere.getByText("Showing 1–25 of 120")).toBeVisible();

    await page.goto("/organizations");
    await page.goto("/organizations/1");
    await expect(page.getByRole("heading", { name: "Northwind Ltd", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Your account, Ana Ruiz" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();

    await page.goBack();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.getByText("Showing 1–25 of 40")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Northwind Ltd" })).toHaveCount(0);

    await elsewhere.reload();
    await expect(elsewhere.getByText("Showing 1–25 of 120")).toBeVisible();
  });
});
