import { screen } from "@testing-library/react";
import { mockApi, TEST_META } from "./test/render";

afterEach(() => {
  document.body.replaceChildren();
});

test("starts the app in the page's #root element", async () => {
  mockApi({ "GET /api/meta": () => TEST_META, "GET /api/organizations": () => [] });
  window.history.replaceState(null, "", "/organizations");
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);

  vi.resetModules();
  await import("./main");

  expect(await screen.findByRole("heading", { level: 1, name: "Organizations" })).toBeInTheDocument();
  window.history.replaceState(null, "", "/");
});

test("without a #root element it stops with a clear message", async () => {
  vi.resetModules();
  await expect(import("./main")).rejects.toThrow("No #root element");
});
