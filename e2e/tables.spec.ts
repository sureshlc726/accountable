// Success criterion 2: organizations, contacts and deals can be added, searched,
// sorted, edited and deleted from their tables, and every change survives a reload.
// Deletes ask first and keep or delete the linked records as spec §1.3 says.
import { expect, test } from "./fixtures";
import { type Contact, type Deal, type Organization, apiGet, pick, search, tableRows } from "./helpers";

test("organizations: add, search, sort, edit and delete", async ({ page, request }) => {
  await page.goto("/organizations");
  await expect(page.getByText("Showing 1–25 of 40")).toBeVisible();

  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name").fill("Zephyr Labs");
  await page.getByLabel("Industry").fill("Software");
  await page.getByRole("button", { name: "Save organization" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();
  await expect(page.getByText("Showing 1–25 of 41")).toBeVisible();

  await search(page, "Search organizations", "zEPHYR");
  await expect(tableRows(page)).toHaveCount(1);
  await expect(tableRows(page).first()).toContainText("Zephyr Labs");

  await page.getByRole("button", { name: "Edit Zephyr Labs" }).click();
  await page.getByLabel("Website").fill("www.zephyr.example.com");
  await page.getByRole("button", { name: "Save organization" }).click();
  await expect(tableRows(page).first()).toContainText("www.zephyr.example.com");

  await page.reload();
  await search(page, "Search organizations", "zephyr");
  await expect(tableRows(page).first()).toContainText("www.zephyr.example.com");

  // Sort by name, then reverse it.
  await search(page, "Search organizations", "");
  await expect(tableRows(page).first()).toContainText("Aster Dental");
  await page.getByRole("columnheader", { name: "Name" }).getByRole("button").click();
  await expect(tableRows(page).first()).toContainText("Zephyr Labs");

  await page.getByRole("button", { name: "Delete Zephyr Labs" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("It has no contacts or deals.");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Organization deleted")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Showing 1–25 of 40")).toBeVisible();
});

test("deleting an organization keeps its contacts and deals", async ({ page, request }) => {
  await page.goto("/organizations");
  await search(page, "Search organizations", "Northwind");
  await page.getByRole("button", { name: "Delete Northwind Ltd" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Its 3 contacts and 2 deals will be kept, with no organization.");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("No organizations match 'Northwind'")).toBeVisible();

  const contacts = await apiGet<Contact[]>(request, "/api/contacts");
  expect(contacts).toHaveLength(150);
  expect(contacts.filter((c) => c.organization_name === "Northwind Ltd")).toHaveLength(0);
  const deals = await apiGet<Deal[]>(request, "/api/deals");
  expect(deals).toHaveLength(120);
});

test("contacts: add a lead, a qualified contact and a customer; search, sort, edit, delete", async ({ page, request }) => {
  await page.goto("/contacts");
  await expect(page.getByText("Showing 1–25 of 150")).toBeVisible();

  for (const [name, status] of [
    ["Zoe Lambert", "Lead"],
    ["Zack Quill", "Qualified"],
    ["Zara Customer", "Customer"],
  ] as const) {
    await page.getByRole("button", { name: "Add contact" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Status", { exact: true }).selectOption({ label: status });
    if (name === "Zoe Lambert") {
      await page.getByLabel("Email").fill("zoe@zephyr.example.com");
      await pick(page, "Organization", "Halvorsen Freight");
    }
    await page.getByRole("button", { name: "Save contact" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await expect(page.getByText("Showing 1–25 of 153")).toBeVisible();

  await search(page, "Search contacts", "zephyr.example");
  await expect(tableRows(page)).toHaveCount(1);
  await expect(tableRows(page).first()).toContainText("Halvorsen Freight");

  await page.getByRole("button", { name: "Edit Zoe Lambert" }).click();
  await page.getByLabel("Status", { exact: true }).selectOption({ label: "Customer" });
  await page.getByRole("button", { name: "Save contact" }).click();
  await page.reload();
  await search(page, "Search contacts", "Zoe Lambert");
  await expect(tableRows(page).first()).toContainText("Customer");

  // Sort by name descending: the Z names come first.
  await search(page, "Search contacts", "");
  await page.getByRole("columnheader", { name: "Name" }).getByRole("button").click();
  await expect(tableRows(page).first()).toContainText(/^Z/);

  await page.getByRole("button", { name: "Delete Zoe Lambert" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Nothing else is linked to them.");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.reload();
  await expect(page.getByText("Showing 1–25 of 152")).toBeVisible();
});

test("deleting a contact keeps their deals and deletes their activities", async ({ page, request }) => {
  const contacts = await apiGet<Contact[]>(request, "/api/contacts");
  const target = contacts.find((c) => c.deal_count > 0 && c.activity_count > 0)!;
  await page.goto("/contacts");
  await search(page, "Search contacts", target.name);
  await page.getByRole("button", { name: `Delete ${target.name}` }).click();
  await expect(page.getByRole("alertdialog")).toContainText("will be kept, with no main contact.");
  await expect(page.getByRole("alertdialog")).toContainText("logged on them will be deleted.");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Contact deleted")).toBeVisible();

  const deals = await apiGet<Deal[]>(request, "/api/deals");
  expect(deals).toHaveLength(120);
  expect(deals.filter((d) => d.contact_id === target.id)).toHaveLength(0);
});

test("deals: add, search, sort, edit and delete", async ({ page, request }) => {
  await page.goto("/deals");
  await expect(page.getByText("Showing 1–25 of 120")).toBeVisible();

  await page.getByRole("button", { name: "Add deal" }).last().click();
  await page.getByLabel("Name").fill("Zeppelin fleet upgrade");
  await page.getByLabel("Value (US$)").fill("149000");
  await page.getByLabel("Stage").selectOption({ label: "Qualified" });
  await page.getByLabel("Close date").fill("2027-02-01");
  await pick(page, "Organization", "Tidewater Logistics");
  await page.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();

  await search(page, "Search deals", "zeppelin");
  await expect(tableRows(page)).toHaveCount(1);
  await expect(tableRows(page).first()).toContainText("US$149,000");
  await expect(tableRows(page).first()).toContainText("25%");
  await expect(tableRows(page).first()).toContainText("Tidewater Logistics");

  await page.getByRole("button", { name: "Edit Zeppelin fleet upgrade" }).click();
  await page.getByLabel("Value (US$)").fill("150000");
  await page.getByRole("button", { name: "Save deal" }).click();
  await page.reload();
  await search(page, "Search deals", "zeppelin");
  await expect(tableRows(page).first()).toContainText("US$150,000");

  // Sort by value, largest first: the new deal is the biggest.
  await search(page, "Search deals", "");
  const value = page.getByRole("columnheader", { name: "Value" }).getByRole("button");
  await value.click();
  await value.click();
  await expect(tableRows(page).first()).toContainText("Zeppelin fleet upgrade");

  await page.getByRole("button", { name: "Delete Zeppelin fleet upgrade" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Its stage history will be deleted with it.");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.reload();
  await expect(page.getByText("Showing 1–25 of 120")).toBeVisible();
});

test("deleting a deal deletes its activities", async ({ page, request }) => {
  const deals = await apiGet<Deal[]>(request, "/api/deals");
  const target = deals.find((d) => d.activity_count > 1 && d.stage === "proposal")!;
  await page.goto(`/deals/${target.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toContainText(`Its ${target.activity_count} activities and its stage history will be deleted with it.`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/deals$/);
  const response = await request.get(`/api/deals/${target.id}/timeline`);
  expect(response.status()).toBe(404);
});

test("late deals stand out in the deals table", async ({ page, request }) => {
  const deals = await apiGet<Deal[]>(request, "/api/deals");
  expect(deals.filter((d) => d.is_late)).toHaveLength(8);
  const unique = (d: Deal) => deals.filter((o) => o.name === d.name).length === 1;
  const late = deals.find((d) => d.is_late && unique(d))!;
  const onTime = deals.find((d) => !d.is_late && d.stage === "proposal" && unique(d))!;
  await page.goto("/deals");
  await search(page, "Search deals", late.name);
  await expect(tableRows(page)).toHaveCount(1);
  await expect(tableRows(page).first().getByText("Late", { exact: true })).toBeVisible();
  // A deal that isn't late has no label.
  await search(page, "Search deals", onTime.name);
  await expect(tableRows(page)).toHaveCount(1);
  await expect(tableRows(page).first().getByText("Late", { exact: true })).toHaveCount(0);
});
