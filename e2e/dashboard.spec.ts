// Success criteria 5 and 6: follow-ups show on the dashboard until they're marked done,
// the dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
import { formatMoneyShort } from "../frontend/src/lib/money";
import { expect, test } from "./fixtures";
import { type Contact, type Deal, apiGet } from "./helpers";

type Dashboard = {
  figures: {
    won_value_cents: number;
    won_count: number;
    lost_count: number;
    win_rate: number;
    open_value_cents: number;
    open_count: number;
    expected_revenue_cents: number;
    follow_ups_due: number;
    follow_ups_overdue: number;
  };
};

test("the figures match the data", async ({ page, request }) => {
  const { figures } = await apiGet<Dashboard>(request, "/api/dashboard");
  await page.goto("/");
  await expect(page.getByTestId("won-figure")).toContainText(formatMoneyShort(figures.won_value_cents));
  await expect(page.getByTestId("won-figure")).toContainText(`${figures.won_count} deals won`);
  await expect(page.getByTestId("open-figure")).toContainText(formatMoneyShort(figures.open_value_cents));
  await expect(page.getByTestId("open-figure")).toContainText(`${figures.open_count} open deals`);
  await expect(page.getByTestId("expected-figure")).toContainText(formatMoneyShort(figures.expected_revenue_cents));
  await expect(page.getByTestId("win-rate-figure")).toContainText(`${Math.round(figures.win_rate * 100)}%`);
  await expect(page.getByTestId("follow-ups-figure")).toContainText(String(figures.follow_ups_due));

  // The figures agree with the deals themselves.
  const deals = await apiGet<Deal[]>(request, "/api/deals");
  const open = deals.filter((d) => !["won", "lost"].includes(d.stage));
  expect(figures.open_count).toBe(open.length);
  expect(figures.open_value_cents).toBe(open.reduce((s, d) => s + d.value_cents, 0));

  // Every chart and list is there.
  for (const name of ["Revenue won by month", "Sales funnel", "Deals won and lost by month"]) {
    await expect(page.getByRole("figure", { name })).toBeVisible();
  }
  await expect(page.getByRole("list", { name: "Overdue" }).getByRole("listitem")).toHaveCount(
    figures.follow_ups_overdue,
  );
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem")).toHaveCount(10);
});

test("a new follow-up shows on the dashboard, and marking it done there removes it", async ({ page, request }) => {
  const contacts = await apiGet<Contact[]>(request, "/api/contacts");
  const person = contacts.find((c) => c.organization_id)!;
  const { figures } = await apiGet<Dashboard>(request, "/api/dashboard");

  await page.goto(`/contacts/${person.id}`);
  const timeline = page.getByRole("region", { name: "Timeline" });
  await timeline.getByLabel("What happened").fill("Send the quote for 40 seats");
  await timeline.getByLabel("Follow-up date (optional)").fill("2026-11-28");
  await timeline.getByRole("button", { name: "Log activity" }).click();
  await expect(timeline.getByRole("listitem").first()).toContainText("Send the quote for 40 seats");

  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  const upcoming = page.getByRole("list", { name: "Next 7 days" });
  const item = upcoming.getByRole("listitem").filter({ hasText: "Send the quote for 40 seats" });
  await expect(item).toContainText("Sat 28 Nov");
  await expect(item.getByRole("link", { name: person.name })).toBeVisible();
  await expect(page.getByTestId("follow-ups-figure")).toContainText(String(figures.follow_ups_due + 1));

  await item.getByRole("checkbox").click();
  await expect(upcoming.getByRole("listitem").filter({ hasText: "Send the quote for 40 seats" })).toHaveCount(0);
  await expect(page.getByTestId("follow-ups-figure")).toContainText(String(figures.follow_ups_due));

  // Done on the contact's timeline too.
  await page.goto(`/contacts/${person.id}`);
  await expect(
    page
      .getByRole("region", { name: "Timeline" })
      .getByRole("listitem")
      .filter({ hasText: "Send the quote for 40 seats" }),
  ).toContainText("Follow-up done");
});

test("winning a deal on the board changes the dashboard", async ({ page, request }) => {
  const before = (await apiGet<Dashboard>(request, "/api/dashboard")).figures;
  const deals = await apiGet<Deal[]>(request, "/api/deals");
  const deal = deals.find((d) => d.stage === "negotiation")!;

  // Win it with the keyboard on the board: Negotiation is next to Won.
  await page.goto("/pipeline");
  const saved = page.waitForResponse((r) => r.url().includes("/move"));
  await page.locator(`[data-deal-id="${deal.id}"]`).first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(200);
  await page.keyboard.press("Space");
  await saved;

  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.getByTestId("won-figure")).toContainText(`${before.won_count + 1} deals won`);
  await expect(page.getByTestId("won-figure")).toContainText(
    formatMoneyShort(before.won_value_cents + deal.value_cents),
  );
  await expect(page.getByTestId("open-figure")).toContainText(`${before.open_count - 1} open deals`);
  const rate = Math.round(((before.won_count + 1) / (before.won_count + 1 + before.lost_count)) * 100);
  await expect(page.getByTestId("win-rate-figure")).toContainText(`${rate}%`);
  await expect(page.getByRole("figure", { name: "Deals won and lost by month" })).toContainText(
    `${before.won_count + 1} deals were won`,
  );
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem").first()).toContainText(
    "Moved from Negotiation to Won",
  );
});
