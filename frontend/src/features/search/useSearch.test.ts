import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { mockApi } from "../../test/render";
import { useSearch } from "./useSearch";

const results = (name: string) => ({ organizations: [{ id: 1, name, industry: null }], contacts: [], deals: [] });

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return createElement(QueryClientProvider, { client }, children);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** Moves the fake clock on, then lets the requests and renders it set off finish. */
async function wait(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
  for (let i = 0; i < 10; i++) await act(() => vi.advanceTimersByTimeAsync(0));
}

test("asks nothing under 2 characters, not counting spaces", async () => {
  const calls = mockApi({ "GET /api/search": () => results("x") });
  const { result } = renderHook(({ q }) => useSearch(q), { wrapper, initialProps: { q: " n " } });
  await wait(500);
  expect(calls).toEqual([]);
  expect(result.current.active).toBe(false);
});

test("one request 150ms after the last key", async () => {
  const calls = mockApi({ "GET /api/search": (call) => results(call.path) });
  const { rerender } = renderHook(({ q }) => useSearch(q), { wrapper, initialProps: { q: "no" } });
  rerender({ q: "nor" });
  await wait(100);
  rerender({ q: "north" });
  await wait(140);
  expect(calls).toEqual([]);
  await wait(20);
  expect(calls.map((c) => c.path)).toEqual(["/api/search?q=north"]);
});

test("keeps the previous results while the next ones load", async () => {
  mockApi({ "GET /api/search": (call) => results(call.path) });
  const { result, rerender } = renderHook(({ q }) => useSearch(q), { wrapper, initialProps: { q: "nor" } });
  expect(result.current.firstLoad).toBe(true);
  await wait(200);
  expect(result.current.results?.organizations[0]?.name).toBe("/api/search?q=nor");

  rerender({ q: "north" });
  expect(result.current.results?.organizations[0]?.name).toBe("/api/search?q=nor");
  expect(result.current.firstLoad).toBe(false);
  await wait(200);
  expect(result.current.results?.organizations[0]?.name).toBe("/api/search?q=north");
});

test("says when the search failed", async () => {
  mockApi({ "GET /api/search": () => new Response(null, { status: 500 }) });
  const { result } = renderHook(() => useSearch("north"), { wrapper });
  await wait(200);
  expect(result.current.failed).toBe(true);
});
