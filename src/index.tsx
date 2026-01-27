import React from "react";
import { render } from "ink";
import { App } from "./ui/App.js";
import { systemClock } from "./domain/clock.js";
import { loadConfig } from "./config/loadConfig.js";
import { createSessionLogger } from "./logging/logger.js";
import { detectLocale } from "./i18n/locale.js";
import type { DrillId, VehicleState } from "./domain/types.js";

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
  const devLaneChange = process.env.DEV_LANE_CHANGE === "1";
  const devRunning = process.env.DEV_RUNNING === "1";
  const initialDrillId: DrillId | undefined = devLaneChange
    ? "lane-change"
    : devRunning
      ? "move-off"
      : undefined;
  const initialVehicle: VehicleState | undefined = devLaneChange
    ? {
        speed: 1,
        gear: "1",
        engine: "Running",
        turnSignal: "Off",
        steerIntent: "Straight",
        clutchLevel: 1,
        brakeLevel: 1
      }
    : devRunning
      ? {
          speed: 1,
          gear: "1",
          engine: "Running",
          turnSignal: "Off",
          steerIntent: "Straight",
          clutchLevel: 0,
          brakeLevel: 0
        }
      : undefined;

  render(
    <App
      config={config}
      clock={systemClock}
      logger={logger}
      sessionId={sessionId}
      locale={locale}
      initialDrillId={initialDrillId}
      initialVehicle={initialVehicle}
    />
  );
};

void run();
