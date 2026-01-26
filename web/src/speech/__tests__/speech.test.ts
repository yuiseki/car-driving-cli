import { describe, expect, it, vi, beforeEach } from "vitest";
import { createSpeechController } from "../speech.js";

class FakeUtterance {
  text: string;
  lang = "";
  constructor(text: string) {
    this.text = text;
  }
}

describe("speech controller", () => {
  let cancel: ReturnType<typeof vi.fn>;
  let speakSpy: ReturnType<typeof vi.fn>;
  let speech: { cancel: () => void; speak: (u: SpeechSynthesisUtterance) => void };
  let now = 0;

  beforeEach(() => {
    cancel = vi.fn();
    speakSpy = vi.fn();
    speech = { cancel, speak: speakSpy };
    now = 0;
  });

  const controller = () =>
    createSpeechController({
      getNow: () => now,
      cooldownMs: 1000,
      speech,
      utteranceFactory: (text) => new FakeUtterance(text) as unknown as SpeechSynthesisUtterance
    });

  it("does not speak when disabled", () => {
    const c = controller();
    const result = c.speak("hello", "en-US");
    expect(result).toBe(false);
    expect(speakSpy).not.toHaveBeenCalled();
  });

  it("speaks after enable", () => {
    const c = controller();
    c.setEnabled(true);
    const result = c.speak("hello", "en-US");
    expect(result).toBe(true);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(speakSpy).toHaveBeenCalledTimes(1);
    const utter = speakSpy.mock.calls[0][0] as FakeUtterance;
    expect(utter.lang).toBe("en-US");
  });

  it("suppresses within cooldown for same key", () => {
    const c = controller();
    c.setEnabled(true);
    now = 0;
    c.speak("hello", "en-US", "k1");
    now = 500;
    const result = c.speak("hello again", "en-US", "k1");
    expect(result).toBe(false);
    expect(speakSpy).toHaveBeenCalledTimes(1);
  });

  it("respects disable after enable", () => {
    const c = controller();
    c.setEnabled(true);
    c.setEnabled(false);
    const result = c.speak("hello", "en-US");
    expect(result).toBe(false);
    expect(speakSpy).toHaveBeenCalledTimes(0);
  });

  it("sets utterance lang", () => {
    const c = controller();
    c.setEnabled(true);
    c.speak("こんにちは", "ja-JP");
    const utter = speakSpy.mock.calls[0][0] as FakeUtterance;
    expect(utter.lang).toBe("ja-JP");
  });
});
