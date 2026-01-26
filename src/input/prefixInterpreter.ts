import type { InputEvent } from "../domain/types.js";
import type { Clock } from "../domain/clock.js";

export type InterpreterResult = {
  event?: InputEvent;
  sequence?: string;
  error?: string;
};

export type PrefixInterpreterOptions = {
  keymap: Record<string, InputEvent>;
  prefixTimeoutMs: number;
  clock: Clock;
  onTimeout?: (sequence: string) => void;
};

export class PrefixInterpreter {
  private keymap: Record<string, InputEvent>;
  private prefixes: Set<string>;
  private pendingPrefix: string | null = null;
  private timeoutId: NodeJS.Timeout | null = null;
  private prefixTimeoutMs: number;
  private clock: Clock;
  private onTimeout?: (sequence: string) => void;

  constructor(options: PrefixInterpreterOptions) {
    this.keymap = options.keymap;
    this.prefixTimeoutMs = options.prefixTimeoutMs;
    this.clock = options.clock;
    this.onTimeout = options.onTimeout;
    this.prefixes = new Set(
      Object.keys(this.keymap)
        .map((sequence) => sequence.split(" ")[0])
        .filter((prefix) => prefix.length === 1)
    );
  }

  dispose() {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
  }

  getPendingPrefix() {
    return this.pendingPrefix;
  }

  feed(key: string): InterpreterResult {
    const normalized = key.trim();
    if (!normalized) {
      return { error: "empty" };
    }

    const direct = this.keymap[normalized];
    if (!this.pendingPrefix && direct) {
      return { event: direct, sequence: normalized };
    }

    if (this.pendingPrefix) {
      const sequence = `${this.pendingPrefix} ${normalized}`;
      this.clearPending();
      const event = this.keymap[sequence];
      if (event) {
        return { event, sequence };
      }
      return { error: "unknown-sequence", sequence };
    }

    if (this.prefixes.has(normalized)) {
      this.pendingPrefix = normalized;
      this.timeoutId = setTimeout(() => {
        const expired = this.pendingPrefix;
        this.pendingPrefix = null;
        this.timeoutId = null;
        if (expired) {
          this.onTimeout?.(expired);
        }
      }, this.prefixTimeoutMs);
      return { sequence: normalized };
    }

    return { error: "unknown-key", sequence: normalized };
  }

  private clearPending() {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    this.pendingPrefix = null;
  }
}
