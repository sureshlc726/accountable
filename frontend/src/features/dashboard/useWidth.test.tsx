import { act, render, renderHook, screen } from "@testing-library/react";
import { useWidth } from "./useWidth";

// A ResizeObserver that the test drives: resize() tells every observer its element changed.
const observers = new Set<{ callback: ResizeObserverCallback; disconnected: boolean }>();
class FakeResizeObserver {
  private readonly entry: { callback: ResizeObserverCallback; disconnected: boolean };
  constructor(callback: ResizeObserverCallback) {
    this.entry = { callback, disconnected: false };
    observers.add(this.entry);
  }
  observe() {}
  unobserve() {}
  disconnect() {
    this.entry.disconnected = true;
  }
}
const resize = () =>
  act(() => {
    for (const { callback } of observers) callback([], {} as ResizeObserver);
  });

let width = 0;
beforeEach(() => {
  observers.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, width, 100));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Measured() {
  const { ref, width: measured } = useWidth<HTMLDivElement>();
  return <div ref={ref}>Width {measured}</div>;
}

test("reports the element's width, in whole pixels, as soon as it's on screen", () => {
  width = 412.8;
  render(<Measured />);
  expect(screen.getByText("Width 412")).toBeInTheDocument();
});

test("follows the element as it resizes", async () => {
  width = 300;
  render(<Measured />);
  width = 640;
  await resize();
  expect(screen.getByText("Width 640")).toBeInTheDocument();
});

test("stops watching once the element is gone", () => {
  width = 300;
  const { unmount } = render(<Measured />);
  unmount();
  expect([...observers].every((observer) => observer.disconnected)).toBe(true);
});

test("stays at 0 when it isn't attached to an element, so nothing is drawn", () => {
  width = 500;
  const { result } = renderHook(() => useWidth<HTMLDivElement>());
  expect(result.current.width).toBe(0);
  expect(observers.size).toBe(0);
});
