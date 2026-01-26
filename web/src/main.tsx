import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App.js";
import { defaultConfig } from "@src/config/defaultConfig.js";
import { systemClock } from "@src/domain/clock.js";
import { detectLocale } from "./webLocale.js";
import { createWebLogger } from "./logging/webLogger.js";

const sessionId = `web-session-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const locale = detectLocale();

const logger = createWebLogger(sessionId);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App config={defaultConfig} clock={systemClock} locale={locale} logger={logger} sessionId={sessionId} />
  </React.StrictMode>
);
