// The theme (R-MODE-1–6): Light, Dark or System, where System follows the device. The mode
// shown is the data-theme attribute on <html>; the tokens in tokens.css do the rest, so a
// change re-renders nothing but what shows the choice.
import { useSyncExternalStore } from "react";

export type ThemeChoice = "light" | "dark" | "system";
export type Mode = "light" | "dark";

// The inline script in index.html reads the same key and values before the app loads.
// Keep them in step.
const STORAGE_KEY = "accountable.mode";
const DARK_DEVICE = "(prefers-color-scheme: dark)";
const CHOICES: readonly string[] = ["light", "dark", "system"];

const listeners = new Set<() => void>();
let state: { choice: ThemeChoice; mode: Mode } | undefined;
let device: MediaQueryList | null = null;

/** The choice saved in this browser. Nothing saved, anything unknown, or blocked storage means System. */
export function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved !== null && CHOICES.includes(saved) ? (saved as ThemeChoice) : "system";
  } catch {
    return "system";
  }
}

function save(choice: ThemeChoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Blocked storage: the choice still applies, for this visit only.
  }
}

function deviceMode(): Mode {
  return globalThis.matchMedia?.(DARK_DEVICE).matches ? "dark" : "light";
}

function onDeviceChange(): void {
  if (state?.choice === "system") apply("system");
}

function followDevice(follow: boolean): void {
  if (follow && !device) {
    device = globalThis.matchMedia?.(DARK_DEVICE) ?? null;
    device?.addEventListener("change", onDeviceChange);
  } else if (!follow && device) {
    device.removeEventListener("change", onDeviceChange);
    device = null;
  }
}

function show(choice: ThemeChoice): void {
  const mode = choice === "system" ? deviceMode() : choice;
  if (mode === "dark") document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
  state = { choice, mode };
  followDevice(choice === "system");
}

function apply(choice: ThemeChoice): void {
  show(choice);
  listeners.forEach((listener) => listener());
}

export function setChoice(choice: ThemeChoice): void {
  save(choice);
  apply(choice);
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function current(): { choice: ThemeChoice; mode: Mode } {
  if (!state) show(readChoice());
  return state!;
}

/** The mode on screen, light or dark, whatever the choice. */
export function useMode(): Mode {
  return useSyncExternalStore(subscribe, () => current().mode);
}

/** The choice and a way to change it, for the menu. */
export function useThemeChoice(): readonly [ThemeChoice, (choice: ThemeChoice) => void] {
  return [useSyncExternalStore(subscribe, () => current().choice), setChoice] as const;
}
