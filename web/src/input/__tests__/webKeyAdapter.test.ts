import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { JSDOM } from "jsdom";
import { createWebKeyAdapter } from "../webKeyAdapter.js";
import { createManualClock } from "@src/domain/clock.js";
import { defaultConfig } from "@src/config/defaultConfig.js";

const fireKey = (key: string) => {
  const event = new KeyboardEvent("keydown", { key });
  window.dispatchEvent(event);
};

describe("webKeyAdapter", () => {
  let onEvent: ReturnType<typeof vi.fn>;
  let clock: ReturnType<typeof createManualClock>;
  let dom: JSDOM;

  beforeEach(() => {
    vi.useFakeTimers();
    onEvent = vi.fn();
    clock = createManualClock(0);
    dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost" });
    // @ts-expect-error node globals
    global.window = dom.window;
    // @ts-expect-error node globals
    global.document = dom.window.document;
    // @ts-expect-error node globals
    global.KeyboardEvent = dom.window.KeyboardEvent;
  });

  afterEach(() => {
    vi.useRealTimers();
    dom.window.close();
    // @ts-expect-error cleanup
    delete global.window;
    // @ts-expect-error cleanup
    delete global.document;
    // @ts-expect-error cleanup
    delete global.KeyboardEvent;
  });

  it("emits event for prefix + key", () => {
    const adapter = createWebKeyAdapter({
      config: defaultConfig,
      clock,
      onEvent
    });
    adapter.start();
    fireKey("g");
    clock.advanceBy(defaultConfig.timing.prefixTimeoutMs / 2);
    fireKey("1");
    adapter.stop();
    expect(onEvent).toHaveBeenCalled();
    const event = onEvent.mock.calls[0][0];
    expect(event.type).toBe("GEAR_SET");
    expect((event as any).gear).toBe("1");
  });

  it("times out prefix and ignores late suffix", () => {
    const adapter = createWebKeyAdapter({
      config: defaultConfig,
      clock,
      onEvent
    });
    adapter.start();
    fireKey("g");
    clock.advanceBy(defaultConfig.timing.prefixTimeoutMs + 10);
    vi.advanceTimersByTime(defaultConfig.timing.prefixTimeoutMs + 10);
    fireKey("1");
    adapter.stop();
    expect(onEvent).not.toHaveBeenCalled();
  });
});
