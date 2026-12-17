import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

/**
 * Shared voice coach for guided workouts and outdoor sessions.
 *
 * Native (iOS/Android) uses the TextToSpeech plugin with the "playback"
 * category, which ducks other audio such as Spotify while speaking and
 * restores it afterwards. The web falls back to speechSynthesis, which
 * cannot duck other apps.
 *
 * Public API contract: speak, stopSpeaking, voiceSupported,
 * readVoiceSettings, writeVoiceSettings. Extend the implementation freely
 * but keep these signatures stable; other features import them.
 */

export type VoiceSettings = {
  enabled: boolean;
  /** 0.5–2, where 1 is normal speed. */
  rate: number;
  /** 0–1. */
  volume: number;
};

export type SpeakOptions = {
  /** Drop anything queued and say this now (countdowns, warnings). */
  interrupt?: boolean;
};

const SETTINGS_KEY = 'viktio.voice.settings';
const DEFAULTS: VoiceSettings = { enabled: true, rate: 1, volume: 1 };
const LANG = 'sv-SE';

export function readVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export function writeVoiceSettings(next: Partial<VoiceSettings>): VoiceSettings {
  const merged = { ...readVoiceSettings(), ...next };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
  } catch {
    // Storage can be unavailable in private browsing; settings then last for the session only.
  }
  return merged;
}

export function voiceSupported(): boolean {
  if (Capacitor.isNativePlatform()) return true;
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

let chain: Promise<void> = Promise.resolve();
let generation = 0;

async function speakNow(text: string, settings: VoiceSettings): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await TextToSpeech.speak({
      text,
      lang: LANG,
      rate: settings.rate,
      volume: settings.volume,
      category: 'playback',
    });
    return;
  }
  await new Promise<void>((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANG;
    utterance.rate = settings.rate;
    utterance.volume = settings.volume;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

/** Queue a phrase. Resolves when it has been spoken, skipped or cancelled. */
export function speak(text: string, options: SpeakOptions = {}): Promise<void> {
  const settings = readVoiceSettings();
  if (!settings.enabled || !text.trim() || !voiceSupported()) return Promise.resolve();
  if (options.interrupt) {
    void stopSpeaking();
  }
  const mine = generation;
  chain = chain
    .catch(() => undefined)
    .then(() => (mine === generation ? speakNow(text, settings) : undefined))
    .catch(() => undefined);
  return chain;
}

export async function stopSpeaking(): Promise<void> {
  generation += 1;
  chain = Promise.resolve();
  try {
    if (Capacitor.isNativePlatform()) await TextToSpeech.stop();
    else if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  } catch {
    // Nothing to stop.
  }
}
