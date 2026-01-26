import type { DrillId } from "../domain/types.js";

const DEFAULT_MIN_MS = 2000;
const DEFAULT_MAX_MS = 8000;

export const getAutoTransitionDelayMs = (
  rng: () => number = Math.random,
  minMs: number = DEFAULT_MIN_MS,
  maxMs: number = DEFAULT_MAX_MS
) => {
  const min = Math.min(minMs, maxMs);
  const max = Math.max(minMs, maxMs);
  const span = max - min;
  return Math.floor(rng() * (span + 1)) + min;
};

export const pickNextDrill = (
  rng: () => number = Math.random,
  candidates: DrillId[] = ["lane-change", "signal-stop"]
) => {
  const fallback: DrillId[] = ["lane-change", "signal-stop"];
  const safeCandidates = candidates.length > 0 ? candidates : fallback;
  const index = Math.floor(rng() * safeCandidates.length);
  return safeCandidates[index];
};
