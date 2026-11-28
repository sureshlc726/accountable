// Success criterion 4: dragging a deal changes its stage and probability, and the
// deals list shows both; a card dropped anywhere stays there after a refresh; the
// totals change at once; a deal added in a column starts at that stage; a deal
// dragged to Won gets today as its close date; late deals stand out.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { type Deal, apiGet, search, tableRows } from "./helpers";

const column = (page: Page, label: string) => page.getByRole("region", { name: `${label} column` });
const card = (page: Page, id: number) => page.locator(`[data-deal-id="${id}"]`).first();
const cardIds = async (col: Locator) =>
  await col.locator("[data-deal-id]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-deal-id"))));

/** A real mouse drag, in small steps so dnd-kit sees it. */
async function drag(page: Page, from: Locator, to: Locator, where: "top" | "center" | "bottom" = "center") {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 8, a.y + a.height / 2 + 8, { steps: 4 });
  const y = where === "top" ? b.y + 6 : where === "bottom" ? b.y + b.height - 6 : b.y + b.height / 2;
  await page.mouse.move(b.x + b.width / 2, y, { steps: 30 });
  // Let dnd-kit settle on the card under the pointer before dropping.
  await page.waitForTimeout(400);
  await page.mouse.up();
}

async function board(request: Parameters<typeof apiGet>[0]) {
  const deals = await apiGet<Deal[]>(request, "/api/deals");
  const inStage = (stage: string) => deals.filter((d) => d.stage === stage).sort((x, y) => x.position - y.position);
  return { deals, inStage };
}

/** Waits for a move to be saved and for the board to reload the deals after it, so the
 * next drag starts on a settled board, as it would for a person. */
async function waitForSave(page: Page) {
  // Both are listened for before the drag starts; the board only reloads deals after a save.
  await Promise.all([
    page.waitForResponse((r) => r.url().includes("/move") && r.request().method() === "POST"),
    page.waitForResponse((r) => r.url().endsWith("/api/deals") && r.request().method() === "GET"),
  ]);
  // dnd-kit plays a short drop animation, and a new drag can't start until it ends.
  await page.waitForTimeout(600);
}

test("dragging to another column changes stage, probability and the totals at once", async ({ page, request }) => {
  const { inStage } = await board(request);
  const moving = inStage("new")[0]!;
  const target = inStage("qualified")[0]!;
  await page.goto("/pipeline");
  await expect(column(page, "New").getByTestId("column-count")).toHaveText("16");
  await expect(page.getByTestId("open-count")).toHaveText("55");

  const saved = waitForSave(page);
  await drag(page, card(page, moving.id), card(page, target.id), "top");
  await expect(column(page, "New").getByTestId("column-count")).toHaveText("15");
  await expect(column(page, "Qualified").getByTestId("column-count")).toHaveText("16");
  await expect(card(page, moving.id)).toContainText("25%");
  await expect(page.getByTestId("open-count")).toHaveText("55");
  await saved;

  await page.reload();
  await expect(column(page, "Qualified").locator(`[data-deal-id="${moving.id}"]`)).toHaveCount(1);
  await expect(column(page, "New").getByTestId("column-count")).toHaveText("15");

  // The deals list shows the new stage and probability.
  await page.goto("/deals");
  await search(page, "Search deals", moving.name);
  const row = tableRows(page)
    .filter({ has: page.getByRole("link", { name: moving.name, exact: true }) })
    .filter({ hasText: "Qualified" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("25%");
});

test("a card dropped within its own column stays where it was dropped, after a refresh", async ({ page, request }) => {
  const { inStage } = await board(request);
  const [first, second, third] = inStage("proposal");
  await page.goto("/pipeline");
  const proposal = column(page, "Proposal");
  await expect.poll(async () => (await cardIds(proposal)).slice(0, 3)).toEqual([first!.id, second!.id, third!.id]);

  // Move the third card to the top.
  let saved = waitForSave(page);
  await drag(page, card(page, third!.id), card(page, first!.id), "top");
  await saved;
  await expect.poll(async () => (await cardIds(proposal)).slice(0, 3)).toEqual([third!.id, first!.id, second!.id]);

  // Move the (new) top card down into the middle of the column, past two cards.
  const fourth = inStage("proposal")[3]!;
  saved = waitForSave(page);
  await drag(page, card(page, third!.id), card(page, fourth.id), "center");
  await saved;
  const order = await cardIds(proposal);
  expect(order.indexOf(third!.id)).toBeGreaterThan(0);

  // Wherever it was dropped, it's still there after a refresh, and so is every other card.
  await page.reload();
  await expect.poll(async () => cardIds(column(page, "Proposal"))).toEqual(order);
});

test("a late deal dragged to Won gets today's date and stops looking late", async ({ page, request }) => {
  const { deals, inStage } = await board(request);
  const late = deals.find((d) => d.is_late)!;
  await page.goto("/pipeline");
  await expect(page.getByTestId("late-count")).toHaveText("8");
  await expect(card(page, late.id)).toHaveAttribute("data-late", "true");
  await expect(card(page, late.id).getByText("Late", { exact: true })).toBeVisible();

  const saved = waitForSave(page);
  await drag(page, card(page, late.id), card(page, inStage("won")[0]!.id), "top");
  await expect(page.getByTestId("late-count")).toHaveText("7");
  await expect(page.getByTestId("open-count")).toHaveText("54");
  await expect(card(page, late.id)).not.toHaveAttribute("data-late", "true");
  await expect(card(page, late.id)).toContainText("27 Nov");
  await expect(card(page, late.id)).toContainText("100%");
  await saved;

  await page.goto(`/deals/${late.id}`);
  await expect(page.getByText("27 Nov 2026").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Timeline" }).getByRole("listitem").first()).toContainText(
    /Moved from \w+ to Won/,
  );
});

test("a deal added in a column starts at that stage, at the top", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal to Proposal" }).click();
  await expect(page.getByLabel("Stage")).toHaveValue("proposal");
  await expect(page.getByLabel("Probability of close (%)")).toHaveValue("50");
  await page.getByLabel("Name").fill("Harbour lighting retrofit");
  await page.getByLabel("Value (US$)").fill("42000");
  await page.getByRole("button", { name: "Save deal" }).click();
  const proposal = column(page, "Proposal");
  await expect(proposal.getByTestId("column-count")).toHaveText("14");
  await expect(proposal.locator("[data-deal-id]").first()).toContainText("Harbour lighting retrofit");
  await expect(page).toHaveURL(/\/pipeline$/);
});

test("a card can be moved with the keyboard", async ({ page, request }) => {
  const { inStage } = await board(request);
  const moving = inStage("negotiation")[0]!;
  await page.goto("/pipeline");
  const saved = waitForSave(page);
  await card(page, moving.id).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(200);
  await page.keyboard.press("Space");
  await saved;
  await expect(column(page, "Proposal").locator(`[data-deal-id="${moving.id}"]`)).toHaveCount(1);
  await expect(column(page, "Negotiation").getByTestId("column-count")).toHaveText("10");
});
