// R-RUN-5: once installed, nothing loads from the internet. The fixture fails any test
// that makes a request off this computer; this test visits every page to be sure, and
// checks that the three brand fonts came from the app itself.
import { expect, test } from "./fixtures";

test("every page works with nothing loaded from the internet, in the brand fonts", async ({ page }) => {
  const fonts: string[] = [];
  page.on("response", (r) => r.url().endsWith(".woff2") && fonts.push(new URL(r.url()).hostname));
  for (const path of [
    "/",
    "/organizations",
    "/organizations/1",
    "/contacts",
    "/contacts/1",
    "/deals",
    "/deals/1",
    "/pipeline",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await page.evaluate(() => document.fonts.ready);
  // The serif is only used in italic (the tagline).
  const loaded = await page.evaluate(async () => ({
    sans: (await document.fonts.load('16px "Instrument Sans Variable"')).length > 0,
    serif: (await document.fonts.load('italic 16px "Instrument Serif"')).length > 0,
    mono: (await document.fonts.load('16px "JetBrains Mono Variable"')).length > 0,
  }));
  expect(loaded).toEqual({ sans: true, serif: true, mono: true });
  expect(fonts.length).toBeGreaterThan(0);
  expect(new Set(fonts)).toEqual(new Set(["localhost"]));
});
