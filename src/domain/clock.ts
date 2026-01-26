export type Clock = {
  now: () => number;
};

export const systemClock: Clock = {
  now: () => Date.now()
};

export const createManualClock = (startMs = 0) => {
  let current = startMs;
  return {
    now: () => current,
    advanceBy: (ms: number) => {
      current += ms;
    }
  };
};
