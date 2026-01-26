export type Locale = "ja" | "en";

export const detectLocale = (): Locale => {
  const raw = process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || "";
  const lower = raw.toLowerCase();
  return lower.startsWith("ja") ? "ja" : "en";
};
