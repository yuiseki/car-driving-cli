export type WebLocale = "ja" | "en";

export const detectLocale = (): WebLocale => {
  const lang = (navigator.language || "").toLowerCase();
  return lang.startsWith("ja") ? "ja" : "en";
};

export const toggleLocale = (current: WebLocale): WebLocale => (current === "ja" ? "en" : "ja");
