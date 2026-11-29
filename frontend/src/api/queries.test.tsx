import { QueryClient, QueryClientProvider, type UseQueryResult } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { deal } from "../test/fixtures";
import { type ApiCall, mockApi, TEST_META } from "../test/render";
import { MetaProvider } from "./meta";
import {
  moveDeal,
  useContact,
  useContacts,
  useContactTimeline,
  useCreateActivity,
  useCreateContact,
  useCreateDeal,
  useCreateOrganization,
  useDashboard,
  useDeal,
  useDeals,
  useDealTimeline,
  useDeleteActivity,
  useDeleteContact,
  useDeleteDeal,
  useDeleteOrganization,
  useMe,
  useOrganization,
  useOrganizations,
  useUpdateActivity,
  useUpdateContact,
  useUpdateDeal,
  useUpdateOrganization,
} from "./queries";

function withQueryClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const saves = (calls: ApiCall[]) => calls.filter((c) => c.method !== "GET");
const fetchesOf = (calls: ApiCall[], path: string) => calls.filter((c) => c.method === "GET" && c.path === path);

type Read = [string, () => UseQueryResult<unknown, Error>, string, string];

const READS: Read[] = [
  ["organizations", useOrganizations, "/api/organizations", "Couldn't load organizations. Try again."],
  ["an organization", () => useOrganization(7), "/api/organizations/7", "Couldn't load the organization. Try again."],
  ["contacts", useContacts, "/api/contacts", "Couldn't load contacts. Try again."],
  ["a contact", () => useContact(7), "/api/contacts/7", "Couldn't load the contact. Try again."],
  ["deals", useDeals, "/api/deals", "Couldn't load deals. Try again."],
  ["a deal", () => useDeal(7), "/api/deals/7", "Couldn't load the deal. Try again."],
  [
    "a contact's timeline",
    () => useContactTimeline(7),
    "/api/contacts/7/timeline",
    "Couldn't load the timeline. Try again.",
  ],
  ["a deal's timeline", () => useDealTimeline(7), "/api/deals/7/timeline", "Couldn't load the timeline. Try again."],
  ["the dashboard", useDashboard, "/api/dashboard", "Couldn't load the dashboard. Try again."],
  ["the signed-in person", useMe, "/api/me", "Couldn't load your account. Try again."],
];

test.each(READS)("loads %s", async (_name, useRead, path) => {
  mockApi({ [`GET ${path}`]: () => ({ loadedFrom: path }) });
  const { result } = renderHook(useRead, { wrapper: withQueryClient() });
  await waitFor(() => expect(result.current.data).toEqual({ loadedFrom: path }));
});

test.each(READS)(
  "when %s can't be loaded, the message says what failed (R-Q-4)",
  async (_name, useRead, path, message) => {
    mockApi({ [`GET ${path}`]: () => new Response("Internal Server Error", { status: 500 }) });
    const { result } = renderHook(useRead, { wrapper: withQueryClient() });
    await waitFor(() => expect(result.current.error?.message).toBe(message));
  },
);

// Each save is a hook that returns a function doing the save, so every row stays type-checked.
type Save = [string, () => () => Promise<unknown>, string];

const SAVES: Save[] = [
  ["creating an organization", saveWith(useCreateOrganization, { name: "Northwind Ltd" }), "POST /api/organizations"],
  [
    "editing an organization",
    saveWith(useUpdateOrganization, { id: 7, body: { name: "Northwind" } }),
    "PATCH /api/organizations/7",
  ],
  ["deleting an organization", saveWith(useDeleteOrganization, 7), "DELETE /api/organizations/7"],
  ["creating a contact", saveWith(useCreateContact, { name: "Ana Ruiz", status: "lead" }), "POST /api/contacts"],
  ["editing a contact", saveWith(useUpdateContact, { id: 7, body: { status: "customer" } }), "PATCH /api/contacts/7"],
  ["deleting a contact", saveWith(useDeleteContact, 7), "DELETE /api/contacts/7"],
  [
    "creating a deal",
    saveWith(useCreateDeal, { name: "POS rollout", stage: "new", value_cents: 100 }),
    "POST /api/deals",
  ],
  ["editing a deal", saveWith(useUpdateDeal, { id: 7, body: { stage: "won" } }), "PATCH /api/deals/7"],
  ["deleting a deal", saveWith(useDeleteDeal, 7), "DELETE /api/deals/7"],
  [
    "logging an activity",
    saveWith(useCreateActivity, { type: "call", description: "Intro", occurred_on: "2026-11-27", done: false }),
    "POST /api/activities",
  ],
  ["editing an activity", saveWith(useUpdateActivity, { id: 7, body: { done: true } }), "PATCH /api/activities/7"],
  ["deleting an activity", saveWith(useDeleteActivity, 7), "DELETE /api/activities/7"],
];

function saveWith<TArgs>(useMutation: () => { mutateAsync: (args: TArgs) => Promise<unknown> }, args: TArgs) {
  return () => {
    const { mutateAsync } = useMutation();
    return () => mutateAsync(args);
  };
}

test.each(SAVES)("%s sends one request to the right route", async (_name, useSave, route) => {
  const [method, path] = route.split(" ");
  const calls = mockApi({ [`${method} ${path}`]: () => ({ id: 7 }) });
  const { result } = renderHook(useSave, { wrapper: withQueryClient() });
  await act(() => result.current());
  expect(saves(calls).map((c) => `${c.method} ${c.path}`)).toEqual([route]);
});

test("a failed save says what couldn't be saved (R-Q-4)", async () => {
  mockApi({ "POST /api/deals": () => new Response("Internal Server Error", { status: 500 }) });
  const { result } = renderHook(saveWith(useCreateDeal, { name: "POS rollout", stage: "new", value_cents: 100 }), {
    wrapper: withQueryClient(),
  });
  await expect(act(() => result.current())).rejects.toThrow("Couldn't save the deal. Try again.");
});

test("after a save, every screen's data is fetched again, but not meta (R-DASH-7)", async () => {
  const calls = mockApi({
    "GET /api/meta": () => TEST_META,
    "GET /api/deals": () => [],
    "GET /api/dashboard": () => ({}),
    "POST /api/deals": () => deal({ id: 9 }),
  });
  const wrapper = withQueryClient();
  const withMeta = ({ children }: { children: ReactNode }) =>
    wrapper({ children: <MetaProvider fallback={null}>{children}</MetaProvider> });
  const { result } = renderHook(
    () => {
      const deals = useDeals();
      const dashboard = useDashboard();
      const create = useCreateDeal();
      return { loaded: deals.isSuccess && dashboard.isSuccess, create };
    },
    { wrapper: withMeta },
  );
  await waitFor(() => expect(result.current.loaded).toBe(true));

  await act(() => result.current.create.mutateAsync({ name: "Fleet", stage: "new", value_cents: 100 }));

  await waitFor(() => expect(fetchesOf(calls, "/api/deals")).toHaveLength(2));
  expect(fetchesOf(calls, "/api/dashboard")).toHaveLength(2);
  expect(fetchesOf(calls, "/api/meta")).toHaveLength(1);
});

test("after deleting a contact, its own page and timeline aren't fetched again, as they'd only answer 404", async () => {
  const calls = mockApi({
    "GET /api/contacts": () => [],
    "GET /api/contacts/:id": () => ({ id: 3 }),
    "GET /api/contacts/:id/timeline": () => [],
    "DELETE /api/contacts/:id": () => undefined,
  });
  const { result } = renderHook(
    () => {
      const list = useContacts();
      const page = useContact(3);
      const timeline = useContactTimeline(3);
      const remove = useDeleteContact();
      return { loaded: list.isSuccess && page.isSuccess && timeline.isSuccess, remove };
    },
    { wrapper: withQueryClient() },
  );
  await waitFor(() => expect(result.current.loaded).toBe(true));

  await act(() => result.current.remove.mutateAsync(3));

  await waitFor(() => expect(fetchesOf(calls, "/api/contacts")).toHaveLength(2));
  expect(fetchesOf(calls, "/api/contacts/3")).toHaveLength(1);
  expect(fetchesOf(calls, "/api/contacts/3/timeline")).toHaveLength(1);
});

test("a card dropped on the board is saved with its new stage and place (R-PIPE-3)", async () => {
  const board = [deal({ id: 5, stage: "won", position: 0 })];
  const calls = mockApi({ "POST /api/deals/:id/move": () => board });
  await expect(moveDeal(5, { stage: "won", index: 0 })).resolves.toEqual(board);
  expect(calls).toEqual([{ method: "POST", path: "/api/deals/5/move", body: { stage: "won", index: 0 } }]);
});

test("a failed move says the deal couldn't be moved (R-PIPE-4)", async () => {
  mockApi({ "POST /api/deals/:id/move": () => new Response("Internal Server Error", { status: 500 }) });
  await expect(moveDeal(5, { stage: "won", index: 0 })).rejects.toThrow("Couldn't move the deal. Try again.");
});
