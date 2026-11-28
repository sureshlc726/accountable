// Light and dark mode (R-MODE-1–6). The mode is the data-theme attribute on <html>; the
// tokens in tokens.css do the rest, so switching re-renders nothing but the toggle.
import { useSyncExternalStore } from "react";

export type Mode = "light" | "dark";

// The inline script in index.html reads the same key before the app loads. Keep them in step.
const STORAGE_KEY = "accountable.mode";

const listeners = new Set<() => void>();
let current: Mode | undefined;

/** The mode saved in this browser. Anything but "dark", or blocked storage, means light. */
export function readMode(): Mode {
  try {
    return localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function save(mode: Mode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Blocked storage: the mode still applies, for this visit only.
  }
}

export function setMode(mode: Mode): void {
  current = mode;
  if (mode === "dark") document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
  save(mode);
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function currentMode(): Mode {
  current ??= readMode();
  return current;
}

export function useMode(): Mode {
  return useSyncExternalStore(subscribe, currentMode);
}
