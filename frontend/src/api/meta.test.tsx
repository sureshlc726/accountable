import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { mockApi, TEST_META } from "../test/render";
import { MetaProvider, StaticMeta, useMeta, useStage } from "./meta";
import type { Meta } from "./types";

// A "today" far from the browser's clock, so a test can only pass if it comes from the API.
const META_FROM_API: Meta = { ...TEST_META, today: "2031-03-14" };

function TodayAndWon() {
  const { today } = useMeta();
  const won = useStage("won");
  return (
    <p>
      Today is {today}; {won.label} is {won.probability}%
    </p>
  );
}

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MetaProvider fallback={<p>Starting Accountable…</p>}>
        <TodayAndWon />
      </MetaProvider>
    </QueryClientProvider>,
  );
}

test("shows the fallback until meta arrives, then today's date from GET /api/meta (R-REC-6)", async () => {
  const calls = mockApi({ "GET /api/meta": () => META_FROM_API });
  renderApp();
  expect(screen.getByText("Starting Accountable…")).toBeInTheDocument();
  expect(await screen.findByText("Today is 2031-03-14; Won is 100%")).toBeInTheDocument();
  expect(screen.queryByText("Starting Accountable…")).toBeNull();
  expect(calls).toEqual([{ method: "GET", path: "/api/meta", body: undefined }]);
});

test("when meta can't be loaded, the app says it can't reach its data (R-Q-4)", async () => {
  mockApi({ "GET /api/meta": () => new Response("Internal Server Error", { status: 500 }) });
  renderApp();
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("Accountable can't reach its data");
  expect(alert).toHaveTextContent("Couldn't start Accountable. Try again.");
  expect(screen.queryByText("Starting Accountable…")).toBeNull();
});

test("when the backend isn't running, the app says to check it (R-Q-4)", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
  renderApp();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Couldn't reach Accountable. Check that it's still running, then try again.",
  );
});

describe("reading meta outside of its provider", () => {
  beforeEach(() => {
    // React logs the thrown error; these tests expect it.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("fails loudly rather than guessing today from the browser's clock (R-REC-6)", () => {
    expect(() => renderHook(() => useMeta())).toThrow("useMeta must be used inside MetaProvider");
  });

  test("a stage meta doesn't know about fails loudly", () => {
    const onlyNew: Meta = { ...TEST_META, stages: TEST_META.stages.slice(0, 1) };
    const wrapper = ({ children }: { children: ReactNode }) => <StaticMeta value={onlyNew}>{children}</StaticMeta>;
    expect(() => renderHook(() => useStage("won"), { wrapper })).toThrow("Unknown stage won");
  });
});
