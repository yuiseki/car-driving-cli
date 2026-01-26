import envPaths from "env-paths";
import path from "path";
import { promises as fs } from "fs";

const paths = envPaths("car-driving-cli");
const tmpRoot = path.join(process.cwd(), "tmp");

export const getDataDir = async () => paths.data;

export const getLogsDir = async () => path.join(tmpRoot, "logs");
export const getSummariesDir = async () => path.join(paths.data, "summaries");
export const getConfigPath = async () => path.join(paths.data, "config.json");

export const ensureDataDirs = async () => {
  const dataDir = await getDataDir();
  const summariesDir = await getSummariesDir();
  await fs.mkdir(dataDir, { recursive: true });
  await fs.mkdir(summariesDir, { recursive: true });
};

export const ensureLogsDir = async () => {
  const logsDir = await getLogsDir();
  await fs.mkdir(logsDir, { recursive: true });
};
