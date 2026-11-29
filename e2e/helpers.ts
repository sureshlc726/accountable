import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";

/** Reads the app's API through the frontend's proxy, to check what was saved. */
export async function apiGet<T>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(path);
  expect(response.ok(), `${path} answered ${response.status()}`).toBeTruthy();
  return (await response.json()) as T;
}

export type Deal = {
  id: number;
  name: string;
  stage: string;
  value_cents: number;
  probability: number;
  close_date: string | null;
  position: number;
  contact_id: number | null;
  contact_name: string | null;
  organization_id: number | null;
  organization_name: string | null;
  is_late: boolean;
  activity_count: number;
};
export type Contact = {
  id: number;
  name: string;
  status: string;
  organization_id: number | null;
  organization_name: string | null;
  deal_count: number;
  activity_count: number;
};
export type Organization = { id: number; name: string; contact_count: number; deal_count: number };

export function tableRows(page: Page): Locator {
  return page.locator("tbody tr");
}

export async function search(page: Page, placeholder: string, text: string): Promise<void> {
  await page.getByPlaceholder(placeholder).fill(text);
}

/** Picks an option in a searchable picker (organization or contact). */
export async function pick(page: Page, label: string, option: string): Promise<void> {
  await page.getByLabel(label, { exact: true }).click();
  // The picker's own search, in its popover, not the top bar's search box.
  await page.locator("[data-radix-popper-content-wrapper] [cmdk-input]").fill(option);
  await page
    .getByRole("option", { name: new RegExp(option) })
    .first()
    .click();
}
