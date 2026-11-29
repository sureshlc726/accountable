import "@testing-library/jest-dom/vitest";
import { fakeAuth } from "./auth";

// Supabase is never reached: every test gets the test double, signed in unless it says otherwise.
vi.mock("../auth/supabase", async () => {
  const { fakeAuth: auth } = await import("./auth");
  return { authClient: async () => auth.client };
});

afterEach(() => fakeAuth.reset());

// jsdom lacks a few browser APIs that Radix and cmdk use.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= function scrollIntoView() {};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => undefined;
