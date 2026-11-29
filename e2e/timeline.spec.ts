// Success criterion 5: an activity or follow-up logged on a contact or deal appears
// in its timeline, newest first, and so does an entry for each change of stage.
import { expect, test } from "./fixtures";
import { type Contact, type Deal, apiGet } from "./helpers";

test("log on a contact and on a deal; the deal's call shows on its main contact too", async ({ page, request }) => {
  const contacts = await apiGet<Contact[]>(request, "/api/contacts");
  const person = contacts.find((c) => c.organization_id && c.deal_count === 0)!;
  await page.goto(`/contacts/${person.id}`);
  const timeline = page.getByRole("region", { name: "Timeline" });
  await timeline.getByLabel("What happened").fill("Met at the trade fair");
  await timeline.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged")).toBeVisible();
  await expect(timeline.getByRole("listitem").first()).toContainText("Met at the trade fair");
  await expect(timeline.getByRole("listitem").first()).toContainText("Note · Today · by Ana Ruiz");

  const deals = await apiGet<Deal[]>(request, "/api/deals");
  const deal = deals.find((d) => d.stage === "qualified" && d.contact_id)!;
  await page.goto(`/deals/${deal.id}`);
  const dealTimeline = page.getByRole("region", { name: "Timeline" });
  await dealTimeline.getByRole("radio", { name: "Call" }).click();
  await dealTimeline.getByLabel("What happened").fill("Call to confirm the budget");
  await dealTimeline.getByLabel("Follow-up date (optional)").fill("2026-12-02");
  await dealTimeline.getByRole("button", { name: "Log activity" }).click();
  const first = dealTimeline.getByRole("listitem").first();
  await expect(first).toContainText("Call to confirm the budget");
  await expect(first).toContainText("Call · Today");
  await expect(first).toContainText("Follow-up 2 Dec");

  // Newest first, and it survives a reload.
  await page.reload();
  await expect(page.getByRole("region", { name: "Timeline" }).getByRole("listitem").first()).toContainText(
    "Call to confirm the budget",
  );

  // The same call shows on the main contact's timeline, linked to the deal.
  await page.goto(`/contacts/${deal.contact_id}`);
  const theirs = page
    .getByRole("region", { name: "Timeline" })
    .getByRole("listitem")
    .filter({ hasText: "Call to confirm the budget" });
  await expect(theirs).toHaveCount(1);
  await expect(theirs.getByRole("link", { name: deal.name })).toBeVisible();
});

test("a change of stage appears as an entry, and activities can be edited, marked done and deleted", async ({
  page,
  request,
}) => {
  const deals = await apiGet<Deal[]>(request, "/api/deals");
  const deal = deals.find((d) => d.stage === "proposal")!;
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Stage").selectOption({ label: "Negotiation" });
  await page.getByRole("button", { name: "Save deal" }).click();
  const timeline = page.getByRole("region", { name: "Timeline" });
  await expect(timeline.getByRole("listitem").first()).toContainText("Moved from Proposal to Negotiation");
  await expect(timeline.getByRole("listitem").first().getByRole("button")).toHaveCount(0);

  await timeline.getByLabel("What happened").fill("Send the contract");
  await timeline.getByLabel("Follow-up date (optional)").fill("2026-11-30");
  await timeline.getByRole("button", { name: "Log activity" }).click();
  const entry = timeline.getByRole("listitem").filter({ hasText: "Send the contract" });
  await expect(entry).toContainText("Follow-up 30 Nov");

  await entry.getByRole("button", { name: "Mark done" }).click();
  await expect(entry).toContainText("Follow-up done");

  await entry.getByRole("button", { name: "Edit activity" }).click();
  await page.getByRole("dialog").getByLabel("What happened").fill("Send the signed contract");
  await page.getByRole("button", { name: "Save activity" }).click();
  const edited = timeline.getByRole("listitem").filter({ hasText: "Send the signed contract" });
  await expect(edited).toHaveCount(1);

  await edited.getByRole("button", { name: "Delete activity" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Only this activity will be deleted.");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(timeline.getByRole("listitem").filter({ hasText: "Send the signed contract" })).toHaveCount(0);
});

test("the dashboard's recent activity says who logged each activity", async ({ page, request }) => {
  const contacts = await apiGet<Contact[]>(request, "/api/contacts");
  await page.goto(`/contacts/${contacts[0]!.id}`);
  const timeline = page.getByRole("region", { name: "Timeline" });
  await timeline.getByLabel("What happened").fill("Asked about delivery times");
  await timeline.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  const newest = page.getByRole("region", { name: "Recent activity" }).getByRole("listitem").first();
  await expect(newest).toContainText("Asked about delivery times");
  await expect(newest).toContainText("by Ana Ruiz");
});
