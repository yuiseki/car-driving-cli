import React from "react";
import { render } from "ink";
import { App } from "./ui/App.js";
import { systemClock } from "./domain/clock.js";
import { loadConfig } from "./config/loadConfig.js";
import { createSessionLogger } from "./logging/logger.js";
import { detectLocale } from "./i18n/locale.js";

const run = async () => {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    // eslint-disable-next-line no-console
    console.error("TTYが必要です。ターミナルから直接実行してください。");
    process.exit(1);
  }

  const config = await loadConfig();
  const sessionId = `session-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const logger = await createSessionLogger(sessionId);
  const locale = detectLocale();

  render(
    <App config={config} clock={systemClock} logger={logger} sessionId={sessionId} locale={locale} />
  );
};

void run();
