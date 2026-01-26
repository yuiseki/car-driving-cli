import { promises as fs } from "fs";
import path from "path";
import { ensureLogsDir, getLogsDir } from "../storage/paths.js";
import type { DrillId, InputEvent, ViolationCode, VehicleState } from "../domain/types.js";

export type LogEntry = {
  timestamp: string;
  sessionId: string;
  drillId: DrillId;
  inputRaw: string;
  event?: InputEvent["type"];
  accepted: boolean;
  violationCode?: ViolationCode;
  stateBefore?: string;
  stateAfter?: string;
  contextPatch?: Record<string, unknown>;
  scoreDelta?: number;
  vehicleSnapshot?: VehicleState;
};

export type SessionLogger = {
  logEvent: (entry: LogEntry) => Promise<void>;
  logSummary: (summary: Record<string, unknown>) => Promise<void>;
};

export const createSessionLogger = async (sessionId: string): Promise<SessionLogger> => {
  await ensureLogsDir();
  const logsDir = await getLogsDir();
  const logPath = path.join(logsDir, `${sessionId}.jsonl`);

  return {
    logEvent: async (entry) => {
      const line = JSON.stringify(entry);
      await fs.appendFile(logPath, `${line}\n`, "utf8");
    },
    logSummary: async (summary) => {
      const line = JSON.stringify({ sessionId, ...summary });
      await fs.appendFile(logPath, `${line}\n`, "utf8");
    }
  };
};
