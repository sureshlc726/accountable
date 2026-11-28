import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { act, renderHook } from "@testing-library/react";
import { SRC } from "../test/tokens";
import { readMode, setMode, subscribe, useMode } from "./theme";

const KEY = "accountable.mode";
const html = document.documentElement;

function storageThrowsOn(method: "getItem" | "setItem") {
  return vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException("Storage is blocked", "SecurityError");
  });
}

beforeEach(() => {
  setMode("light");
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("starts in light mode with empty storage", () => {
  expect(readMode()).toBe("light");
});

test("reads a saved dark mode", () => {
  localStorage.setItem(KEY, "dark");
  expect(readMode()).toBe("dark");
});

test("treats any other saved value as light", () => {
  for (const junk of ["light", "Dark", "night", ""]) {
    localStorage.setItem(KEY, junk);
    expect(readMode()).toBe("light");
  }
});

test("treats storage that throws on read as light, with no error", () => {
  storageThrowsOn("getItem");
  const consoleError = vi.spyOn(console, "error");
  expect(readMode()).toBe("light");
  expect(consoleError).not.toHaveBeenCalled();
});

test("setMode switches <html> and saves the choice", () => {
  setMode("dark");
  expect(html).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem(KEY)).toBe("dark");

  setMode("light");
  expect(html).not.toHaveAttribute("data-theme");
  expect(localStorage.getItem(KEY)).toBe("light");
});

test("switching still works for the session when storage throws on write", () => {
  storageThrowsOn("setItem");
  const { result } = renderHook(() => useMode());
  act(() => setMode("dark"));
  expect(html).toHaveAttribute("data-theme", "dark");
  expect(result.current).toBe("dark");
});

test("subscribers hear about each change until they unsubscribe", () => {
  const listener = vi.fn();
  const unsubscribe = subscribe(listener);
  setMode("dark");
  setMode("light");
  expect(listener).toHaveBeenCalledTimes(2);
  unsubscribe();
  setMode("dark");
  expect(listener).toHaveBeenCalledTimes(2);
});

test("useMode re-renders with the new mode", () => {
  const { result } = renderHook(() => useMode());
  expect(result.current).toBe("light");
  act(() => setMode("dark"));
  expect(result.current).toBe("dark");
  act(() => setMode("light"));
  expect(result.current).toBe("light");
});

describe("the inline script in index.html", () => {
  // It runs before the app, so it can't import theme.ts; it must agree with it.
  const indexHtml = readFileSync(join(dirname(SRC), "index.html"), "utf8");
  const inlineScript = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)?.[1] ?? "";
  const runInlineScript = () => new Function(inlineScript)();

  beforeEach(() => html.removeAttribute("data-theme"));

  test("runs in <head>, before the stylesheet and the app", () => {
    const head = indexHtml.slice(0, indexHtml.indexOf("</head>"));
    expect(inlineScript.trim()).not.toBe("");
    expect(head).toContain(inlineScript);
    expect(indexHtml.indexOf(inlineScript)).toBeLessThan(indexHtml.indexOf('<script type="module"'));
  });

  test("applies a saved dark mode, using the same key and value as theme.ts", () => {
    setMode("dark");
    html.removeAttribute("data-theme");
    runInlineScript();
    expect(html).toHaveAttribute("data-theme", "dark");
  });

  test("leaves light mode alone for a saved light, a junk value or nothing saved", () => {
    for (const saved of ["light", "night", null]) {
      if (saved === null) localStorage.clear();
      else localStorage.setItem(KEY, saved);
      runInlineScript();
      expect(html).not.toHaveAttribute("data-theme");
    }
  });

  test("leaves light mode alone, with no error, when storage throws", () => {
    localStorage.setItem(KEY, "dark");
    storageThrowsOn("getItem");
    expect(runInlineScript).not.toThrow();
    expect(html).not.toHaveAttribute("data-theme");
  });
});
