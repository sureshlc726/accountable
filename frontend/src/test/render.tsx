// Test helpers: a fixed Meta, a fake API, and a router around the component under test.
import * as Tooltip from "@radix-ui/react-tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { StaticMeta } from "../api/meta";
import type { Meta } from "../api/types";

export const TEST_META: Meta = {
  today: "2026-11-27",
  time_zone: "UTC",
  stages: [
    { key: "new", label: "New", probability: 10, is_open: true },
    { key: "qualified", label: "Qualified", probability: 25, is_open: true },
    { key: "proposal", label: "Proposal", probability: 50, is_open: true },
    { key: "negotiation", label: "Negotiation", probability: 75, is_open: true },
    { key: "won", label: "Won", probability: 100, is_open: false },
    { key: "lost", label: "Lost", probability: 0, is_open: false },
  ],
};

export type ApiCall = { method: string; path: string; body: unknown };
type Handler = (call: ApiCall) => unknown;

/** Replaces fetch with a fake API. Routes look like "GET /api/deals" or
 * "PATCH /api/deals/:id". A handler returns the JSON body, or a Response. */
export function mockApi(routes: Record<string, Handler>): ApiCall[] {
  const calls: ApiCall[] = [];
  const matchers = Object.entries(routes).map(([key, handler]) => {
    const [method, pattern] = key.split(" ") as [string, string];
    const regex = new RegExp(`^${pattern.replace(/:[a-z_]+/g, "[^/]+")}$`);
    return { method, regex, handler };
  });
  vi.stubGlobal("fetch", async (input: Request | string, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const url = new URL(request.url);
    const text = request.method === "GET" || request.method === "DELETE" ? "" : await request.clone().text();
    const call = { method: request.method, path: url.pathname + url.search, body: text ? JSON.parse(text) : undefined };
    calls.push(call);
    const match = matchers.find((m) => m.method === request.method && m.regex.test(url.pathname));
    if (!match) return Response.json({ detail: `No mock for ${request.method} ${url.pathname}` }, { status: 500 });
    const result = match.handler(call);
    if (result instanceof Response) return result;
    if (result === undefined) return new Response(null, { status: 204 });
    return Response.json(result);
  });
  return calls;
}

export function renderWithApp(
  ui: ReactNode,
  { path = "/", at = "/", meta = TEST_META }: { path?: string; at?: string; meta?: Meta } = {},
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path, element: ui },
      { path: "*", element: <div>Elsewhere</div> },
    ],
    { initialEntries: [at] },
  );
  const result = render(
    <QueryClientProvider client={client}>
      <Tooltip.Provider>
        <StaticMeta value={meta}>
          <RouterProvider router={router} />
        </StaticMeta>
      </Tooltip.Provider>
    </QueryClientProvider>,
  );
  return { ...result, router, client };
}

afterEach(() => {
  vi.unstubAllGlobals();
});
