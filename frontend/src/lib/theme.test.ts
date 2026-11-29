import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { act, renderHook } from "@testing-library/react";
import { SRC } from "../test/tokens";
import { readChoice, setChoice, subscribe, useMode, useThemeChoice } from "./theme";

const KEY = "accountable.mode";
const html = document.documentElement;

function storageThrowsOn(method: "getItem" | "setItem") {
  return vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException("Storage is blocked", "SecurityError");
  });
}

/** A device whose light or dark setting the test controls, like matchMedia. */
function device(initiallyDark: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: initiallyDark,
    media: "(prefers-color-scheme: dark)",
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );
  return {
    listening: () => listeners.size,
    turn(dark: boolean) {
      query.matches = dark;
      listeners.forEach((listener) => listener());
    },
  };
}

beforeEach(() => {
  setChoice("light");
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("System is the choice when nothing, or anything unknown, is saved (R-MODE-1)", () => {
  expect(readChoice()).toBe("system");
  for (const junk of ["Dark", "night", ""]) {
    localStorage.setItem(KEY, junk);
    expect(readChoice()).toBe("system");
  }
});

test("a saved light or dark from before System existed still works", () => {
  localStorage.setItem(KEY, "dark");
  expect(readChoice()).toBe("dark");
  localStorage.setItem(KEY, "light");
  expect(readChoice()).toBe("light");
});

test("blocked storage means System, with no error (R-MODE-3)", () => {
  storageThrowsOn("getItem");
  const consoleError = vi.spyOn(console, "error");
  expect(readChoice()).toBe("system");
  expect(consoleError).not.toHaveBeenCalled();
});

test("each choice applies at once and is saved", () => {
  device(true);
  setChoice("dark");
  expect(html).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem(KEY)).toBe("dark");

  setChoice("light");
  expect(html).not.toHaveAttribute("data-theme");
  expect(localStorage.getItem(KEY)).toBe("light");

  setChoice("system");
  expect(html).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem(KEY)).toBe("system");
});

test("System follows the device as it changes, with no reload (R-MODE-6)", () => {
  const phone = device(false);
  const { result } = renderHook(() => useMode());
  act(() => setChoice("system"));
  expect(html).not.toHaveAttribute("data-theme");

  act(() => phone.turn(true));
  expect(html).toHaveAttribute("data-theme", "dark");
  expect(result.current).toBe("dark");

  act(() => phone.turn(false));
  expect(html).not.toHaveAttribute("data-theme");
  expect(result.current).toBe("light");
});

test("Light and Dark stop following the device", () => {
  const phone = device(false);
  setChoice("system");
  expect(phone.listening()).toBe(1);
  setChoice("light");
  expect(phone.listening()).toBe(0);
  phone.turn(true);
  expect(html).not.toHaveAttribute("data-theme");
});

test("with no matchMedia, System is light", () => {
  vi.stubGlobal("matchMedia", undefined);
  setChoice("system");
  expect(html).not.toHaveAttribute("data-theme");
});

test("switching still works for the visit when storage throws on write", () => {
  storageThrowsOn("setItem");
  const { result } = renderHook(() => useMode());
  act(() => setChoice("dark"));
  expect(html).toHaveAttribute("data-theme", "dark");
  expect(result.current).toBe("dark");
});

test("subscribers hear about each change until they unsubscribe", () => {
  const listener = vi.fn();
  const unsubscribe = subscribe(listener);
  setChoice("dark");
  setChoice("light");
  expect(listener).toHaveBeenCalledTimes(2);
  unsubscribe();
  setChoice("dark");
  expect(listener).toHaveBeenCalledTimes(2);
});

test("useThemeChoice gives the choice and changes it; useMode gives the mode shown", () => {
  device(true);
  const choice = renderHook(() => useThemeChoice());
  const mode = renderHook(() => useMode());
  expect(choice.result.current[0]).toBe("light");
  act(() => choice.result.current[1]("system"));
  expect(choice.result.current[0]).toBe("system");
  expect(mode.result.current).toBe("dark");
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
    device(false);
    setChoice("dark");
    html.removeAttribute("data-theme");
    runInlineScript();
    expect(html).toHaveAttribute("data-theme", "dark");
  });

  test("follows a dark device for System, nothing saved or a junk value", () => {
    device(true);
    for (const saved of ["system", "night", null]) {
      html.removeAttribute("data-theme");
      if (saved === null) localStorage.clear();
      else localStorage.setItem(KEY, saved);
      runInlineScript();
      expect(html, String(saved)).toHaveAttribute("data-theme", "dark");
    }
  });

  test("leaves light mode alone for a saved light, or System on a light device", () => {
    device(true);
    localStorage.setItem(KEY, "light");
    runInlineScript();
    expect(html).not.toHaveAttribute("data-theme");

    device(false);
    localStorage.setItem(KEY, "system");
    runInlineScript();
    expect(html).not.toHaveAttribute("data-theme");
  });

  test("follows the device, with no error, when storage throws", () => {
    device(true);
    storageThrowsOn("getItem");
    expect(runInlineScript).not.toThrow();
    expect(html).toHaveAttribute("data-theme", "dark");
  });
});
