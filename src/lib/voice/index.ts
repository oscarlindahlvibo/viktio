import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

/**
 * Shared voice coach for guided workouts and outdoor sessions.
 *
 * Native uses the TextToSpeech plugin with the "playback" category.
 * Ducking depends on the plugin and platform. Web speechSynthesis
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
let fallbackSettings = DEFAULTS;

export function readVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : fallbackSettings;
  } catch {
    return fallbackSettings;
  }
}

export function writeVoiceSettings(next: Partial<VoiceSettings>): VoiceSettings {
  const merged = { ...readVoiceSettings(), ...next };
  fallbackSettings = merged;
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
let stopping: Promise<void> = Promise.resolve();
let resolveCurrentSpeech: (() => void) | undefined;

function speakNow(text: string, settings: VoiceSettings): Promise<void> {
  return new Promise<void>((resolve) => {
    const finish = () => {
      if (resolveCurrentSpeech === finish) resolveCurrentSpeech = undefined;
      resolve();
    };
    resolveCurrentSpeech = finish;
    if (Capacitor.isNativePlatform()) {
      void TextToSpeech.speak({
        text,
        lang: LANG,
        rate: settings.rate,
        volume: settings.volume,
        category: 'playback',
      }).then(finish, finish);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANG;
    utterance.rate = settings.rate;
    utterance.volume = settings.volume;
    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
  });
}

/** Queue a phrase. Resolves when it has been spoken, skipped or cancelled. */
export function speak(text: string, options: SpeakOptions = {}): Promise<void> {
  if (!text.trim() || !voiceSupported()) return Promise.resolve();
  if (options.interrupt) void stopSpeaking();
  const mine = generation;
  chain = chain
    .catch(() => undefined)
    .then(() => {
      const settings = readVoiceSettings();
      if (mine === generation && settings.enabled && settings.volume > 0) return speakNow(text, settings);
    })
    .catch(() => undefined);
  return chain;
}

export async function stopSpeaking(): Promise<void> {
  generation += 1;
  resolveCurrentSpeech?.();
  if (Capacitor.isNativePlatform()) {
    stopping = stopping.then(() => TextToSpeech.stop()).catch(() => undefined);
    chain = stopping;
    await stopping;
  } else {
    chain = Promise.resolve();
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch {
      // Some engines reject cancellation when speech is unavailable.
    }
  }
}
