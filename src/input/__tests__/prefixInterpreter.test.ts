import { describe, expect, it, vi } from "vitest";
import { PrefixInterpreter } from "../prefixInterpreter.js";
import type { InputEvent } from "../../domain/types.js";

const keymap: Record<string, InputEvent> = {
  "g 1": { type: "GEAR_SET", gear: "1" },
  "h": { type: "STEER_START", direction: "Left" }
};

describe("PrefixInterpreter", () => {
  it("resolves direct key", () => {
    const interpreter = new PrefixInterpreter({
      keymap,
      prefixTimeoutMs: 200,
      clock: { now: () => 0 }
    });

    const result = interpreter.feed("h");
    expect(result.event?.type).toBe("STEER_START");
    interpreter.dispose();
  });

  it("times out pending prefix", () => {
    vi.useFakeTimers();
    const onTimeout = vi.fn();

    const interpreter = new PrefixInterpreter({
      keymap,
      prefixTimeoutMs: 200,
      clock: { now: () => 0 },
      onTimeout
    });

    const pending = interpreter.feed("g");
    expect(pending.sequence).toBe("g");

    vi.advanceTimersByTime(201);
    expect(onTimeout).toHaveBeenCalledWith("g");

    interpreter.dispose();
    vi.useRealTimers();
  });
});
