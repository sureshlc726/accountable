// Success criterion 4: the top bar's search finds an organization, a contact and a deal
// by part of the name, in any case, and opens each one (R-SRCH-1 to 5).
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { type Contact, type Deal, type Organization, apiGet } from "./helpers";

/** A piece from the middle of a name, in the other case, so neither the start nor the case helps. */
function partOf(name: string): string {
  const word = name.split(" ").find((w) => w.length >= 5) ?? name;
  return word.slice(1, 5).toUpperCase();
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Opens the match whose name, followed by its detail, is the one given. */
async function findAndOpen(page: Page, name: string, address: string, detail = "") {
  const box = page.getByRole("banner").getByPlaceholder("Search");
  await box.fill(partOf(name));
  await page.getByRole("option", { name: new RegExp(`^${escaped(name)}\\s*${escaped(detail)}`) }).click();
  await expect(page).toHaveURL(address);
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await expect(box).toHaveValue("");
}

test("finds an organization, a contact and a deal by part of the name, and opens each", async ({ page, request }) => {
  const [organization] = await apiGet<Organization[]>(request, "/api/organizations");
  const [contact] = await apiGet<Contact[]>(request, "/api/contacts");
  const [deal] = await apiGet<Deal[]>(request, "/api/deals");
  await page.goto("/pipeline");
  await findAndOpen(page, organization!.name, `/organizations/${organization!.id}`);
  await findAndOpen(page, contact!.name, `/contacts/${contact!.id}`);
  await findAndOpen(page, deal!.name, `/deals/${deal!.id}`, deal!.organization_name ?? "");
});

test("/ puts the cursor in the search box, and Esc closes then clears it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await page.keyboard.press("/");
  const box = page.getByRole("banner").getByPlaceholder("Search");
  await expect(box).toBeFocused();
  await page.keyboard.type("north");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(box).toHaveValue("");
});

test("no matches says so", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("banner").getByPlaceholder("Search").fill("qqzz");
  await expect(page.getByText("No organizations, contacts or deals match 'qqzz'")).toBeVisible();
});
