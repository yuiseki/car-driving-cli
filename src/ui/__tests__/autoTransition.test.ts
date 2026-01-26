import { describe, expect, it } from "vitest";
import { getAutoTransitionDelayMs, pickNextDrill } from "../autoTransition.js";

describe("autoTransition helpers", () => {
  it("returns delay within range", () => {
    const min = 2000;
    const max = 8000;
    expect(getAutoTransitionDelayMs(() => 0, min, max)).toBe(min);
    expect(getAutoTransitionDelayMs(() => 0.9999, min, max)).toBe(max);
  });

  it("picks deterministic drill based on rng", () => {
    expect(pickNextDrill(() => 0)).toBe("lane-change");
    expect(pickNextDrill(() => 0.999)).toBe("signal-stop");
  });
});
