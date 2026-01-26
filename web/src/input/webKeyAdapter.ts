import { PrefixInterpreter } from "@src/input/prefixInterpreter.js";
import { resolveKeymap } from "@src/input/keymap.js";
import type { AppConfig } from "@src/config/schema.js";
import type { Clock } from "@src/domain/clock.js";
import type { InputEvent } from "@src/domain/types.js";

const normalizeKey = (event: KeyboardEvent) => {
  if (event.key === " ") return "space";
  if (event.key === "Tab") return "tab";
  return event.key.toLowerCase();
};

export type WebKeyAdapterOptions = {
  config: AppConfig;
  clock: Clock;
  onEvent: (event: InputEvent, raw: string) => void;
  onError?: (message: string) => void;
};

export const createWebKeyAdapter = (opts: WebKeyAdapterOptions) => {
  const keymap = resolveKeymap(opts.config);
  const interpreter = new PrefixInterpreter({
    keymap,
    prefixTimeoutMs: opts.config.timing.prefixTimeoutMs,
    clock: opts.clock,
    onTimeout: () => {
      /* no-op for web; could surface a hint */
    }
  });

  const handleKeydown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const normalized = normalizeKey(event);
    const result = interpreter.feed(normalized);
    if (result.event) {
      opts.onEvent(result.event as InputEvent, result.sequence ?? normalized);
      event.preventDefault();
      return;
    }
    if (result.error) {
      opts.onError?.(result.error);
    }
  };

  return {
    start() {
      window.addEventListener("keydown", handleKeydown);
    },
    stop() {
      window.removeEventListener("keydown", handleKeydown);
    }
  };
};
