import { promises as fs } from "fs";
import path from "path";
import { configSchema, type AppConfig } from "./schema.js";
import { defaultConfig } from "./defaultConfig.js";
import { getConfigPath, ensureDataDirs } from "../storage/paths.js";

export const loadConfig = async (): Promise<AppConfig> => {
  const configPath = await getConfigPath();
  await ensureDataDirs();
  try {
    const raw = await fs.readFile(configPath, "utf8");
    const parsed = configSchema.parse(JSON.parse(raw));
    return parsed;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      await fs.writeFile(configPath, JSON.stringify(defaultConfig, null, 2), "utf8");
      return defaultConfig;
    }
    return defaultConfig;
  }
};
