import type { SessionLogger } from "@src/logging/logger.js";

const STORAGE_KEY_PREFIX = "mt-trainer-web-log-";

export const createWebLogger = (sessionId: string): SessionLogger => {
  const key = `${STORAGE_KEY_PREFIX}${sessionId}`;

  const append = (record: unknown) => {
    try {
      const existing = window.localStorage.getItem(key);
      const arr = existing ? (JSON.parse(existing) as unknown[]) : [];
      arr.push(record);
      window.localStorage.setItem(key, JSON.stringify(arr));
    } catch {
      // swallow errors in web logger to avoid breaking UI
    }
  };

  return {
    logEvent: async (payload) => append({ type: "event", payload }),
    logSummary: async (payload) => append({ type: "summary", payload })
  };
};
