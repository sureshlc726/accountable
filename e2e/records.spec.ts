// Success criterion 3: contacts can be filtered by status, and each record's page
// shows the records it's linked to.
import { expect, PEOPLE, test } from "./fixtures";
import { type Deal, apiGet, search } from "./helpers";

test("contacts can be filtered by each status", async ({ page }) => {
  await page.goto("/contacts");
  await expect(page.getByText("Showing 1–25 of 150")).toBeVisible();
  for (const [chip, total] of [
    ["Lead", 75],
    ["Qualified", 30],
    ["Customer", 45],
    ["All", 150],
  ] as const) {
    await page
      .getByRole("group", { name: "Filter by status" })
      .getByRole("button", { name: new RegExp(`^${chip}`) })
      .click();
    await expect(page.getByText(`Showing 1–25 of ${total}`)).toBeVisible();
  }
  // The filter is in the address, so a reload keeps it.
  await page.getByRole("button", { name: /^Customer/ }).click();
  await page.reload();
  await expect(page.getByText("Showing 1–25 of 45")).toBeVisible();
});

test("each record's page shows and links to its linked records", async ({ page, request }) => {
  await page.goto("/organizations/1");
  await expect(page.getByRole("heading", { name: "Northwind Ltd", level: 1 })).toBeVisible();
  const contacts = page.getByRole("region", { name: "Contacts" }).getByRole("link");
  const deals = page.getByRole("region", { name: "Deals" }).getByRole("link");
  await expect(contacts).toHaveCount(3);
  await expect(deals).toHaveCount(2);

  // Contact page: links back to its organization, lists its deals, has a timeline.
  const contactName = (await contacts.first().textContent())!;
  await contacts.first().click();
  await expect(page.getByRole("heading", { name: contactName, level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Northwind Ltd" })).toHaveAttribute("href", "/organizations/1");
  await expect(page.getByRole("region", { name: "Timeline" })).toBeVisible();

  // Deal page: links to its organization and its main contact.
  const all = await apiGet<Deal[]>(request, "/api/deals");
  const deal = all.find((d) => d.organization_id && d.contact_id)!;
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { name: deal.name, level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: deal.contact_name! })).toHaveAttribute(
    "href",
    `/contacts/${deal.contact_id}`,
  );
  await page.getByRole("link", { name: deal.contact_name! }).click();
  await expect(
    page.getByRole("region", { name: "Deals" }).getByRole("link", { name: deal.name }).first(),
  ).toBeVisible();
});

test("an unknown record says it wasn't found", async ({ page, problems }) => {
  await page.goto("/deals/9999");
  await expect(page.getByRole("heading", { name: "Deal not found" })).toBeVisible();
  // The browser reports the 404 response itself; that one is expected here.
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes("404")));
});

test("a record shows who added it and, after someone else changes it, who last changed it", async ({
  page,
  openAs,
}) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Quayside Traders");
  await dialog.getByRole("button", { name: "Save organization" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();
  await search(page, "Search organizations", "Quayside");
  await page.getByRole("link", { name: "Quayside Traders" }).click();
  await expect(page.getByText(/^Added by Ana Ruiz on \d+ \w+ 2026$/)).toBeVisible();
  const address = page.url();

  // Ben, signed in in another browser, changes it.
  const ben = await openAs(PEOPLE.ben);
  await ben.goto(address);
  await ben.getByRole("button", { name: "Edit", exact: true }).first().click();
  await ben.getByRole("dialog").getByLabel("Industry").fill("Retail");
  await ben.getByRole("dialog").getByRole("button", { name: "Save organization" }).click();
  await expect(ben.getByText("Last changed by Ben Ode", { exact: false })).toBeVisible();

  await page.reload();
  await expect(page.getByText(/Added by Ana Ruiz on .* · Last changed by Ben Ode on /)).toBeVisible();
});

test.describe("someone with no display name", () => {
  test.use({ asPerson: PEOPLE.casey });

  test("shows as their email", async ({ page }) => {
    await page.goto("/contacts/1");
    await page.getByRole("button", { name: "Edit", exact: true }).first().click();
    await page.getByRole("dialog").getByLabel("Job title").fill("Head of buying");
    await page.getByRole("dialog").getByRole("button", { name: "Save contact" }).click();
    await expect(page.getByText(/Last changed by casey@example.com on /)).toBeVisible();
  });
});

test("a sample record was added by Sample data", async ({ page }) => {
  await page.goto("/organizations/1");
  await expect(page.getByText(/^Added by Sample data on /)).toBeVisible();
});
