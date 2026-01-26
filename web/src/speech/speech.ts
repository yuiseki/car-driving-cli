type SpeechLike = {
  cancel: () => void;
  speak: (utterance: SpeechSynthesisUtterance) => void;
};

type SpeechControllerOptions = {
  getNow: () => number;
  cooldownMs: number;
  speech?: SpeechLike;
  utteranceFactory?: (text: string) => SpeechSynthesisUtterance;
};

export const createSpeechController = (opts: SpeechControllerOptions) => {
  const speech = opts.speech ?? (globalThis as any).speechSynthesis;
  const utteranceFactory = opts.utteranceFactory ?? ((text: string) => new SpeechSynthesisUtterance(text));
  let enabled = false;
  const lastByKey = new Map<string, number>();

  const setEnabled = (value: boolean) => {
    enabled = value;
  };

  const speak = (text: string, lang: string, key: string = text) => {
    if (!enabled || !speech) return false;
    const now = opts.getNow();
    const last = lastByKey.get(key);
    if (last !== undefined && now - last < opts.cooldownMs) return false;

    const utterance = utteranceFactory(text);
    utterance.lang = lang;
    speech.cancel();
    speech.speak(utterance);
    lastByKey.set(key, now);
    return true;
  };

  return {
    setEnabled,
    speak
  };
};
