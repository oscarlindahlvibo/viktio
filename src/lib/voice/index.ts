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
  /** A chosen Swedish voice by its voiceURI. Missing or null lets the phone choose. */
  voiceId?: string | null;
};

export type VoiceOption = { id: string; name: string; quality: 'Premium' | 'Förbättrad' | null; index: number };

const isSwedish = (lang: string) => lang.replace('_', '-').toLowerCase().startsWith('sv');

function quality(uri: string, name: string): VoiceOption['quality'] {
  const text = `${uri} ${name}`.toLowerCase();
  if (text.includes('premium')) return 'Premium';
  if (text.includes('enhanced') || text.includes('förbättrad')) return 'Förbättrad';
  return null;
}

function webVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  if (!synth?.getVoices) return Promise.resolve([]);
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  // Chrome and Safari fill the list a moment after the page loads.
  return new Promise((resolve) => {
    const done = () => resolve(synth.getVoices());
    synth.addEventListener?.('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
}

let nativeVoices: Promise<{ name: string; lang: string; voiceURI: string }[]> | undefined;
function allNativeVoices() {
  nativeVoices ??= TextToSpeech.getSupportedVoices().then(({ voices }) => voices).catch(() => {
    nativeVoices = undefined;
    return [];
  });
  return nativeVoices;
}

/** The Swedish voices this phone or browser offers, best quality first. */
export async function listSwedishVoices(): Promise<VoiceOption[]> {
  const all = Capacitor.isNativePlatform() ? await allNativeVoices() : await webVoices();
  const order = { Premium: 0, Förbättrad: 1 } as Record<string, number>;
  return all
    .map((voice, index) => ({ voice, index }))
    .filter(({ voice }) => isSwedish(voice.lang))
    .map(({ voice, index }) => ({ id: voice.voiceURI || voice.name, name: voice.name.replace(/\s*\((enhanced|premium|förbättrad)\)/i, ''), quality: quality(voice.voiceURI ?? '', voice.name), index }))
    .sort((a, b) => (order[a.quality ?? ''] ?? 2) - (order[b.quality ?? ''] ?? 2) || a.name.localeCompare(b.name, 'sv'));
}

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

/** The best Swedish voice the browser offers, or null when it has none. */
export function swedishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = (window.speechSynthesis.getVoices?.() ?? []).filter((voice) => isSwedish(voice.lang));
  const chosen = readVoiceSettings().voiceId;
  return voices.find((voice) => chosen && (voice.voiceURI || voice.name) === chosen)
    ?? voices.find((voice) => voice.localService) ?? voices[0] ?? null;
}

/**
 * Safari only lets a page speak after speech has started inside a tap. Speech here is queued
 * behind promises, so the first tap anywhere starts a silent utterance to open the door.
 */
let unlocked = false;
export function unlockVoice() {
  if (unlocked || Capacitor.isNativePlatform() || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  unlocked = true;
  try {
    const silent = new SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    silent.lang = LANG;
    window.speechSynthesis.speak(silent);
  } catch {
    unlocked = false;
  }
}
if (typeof document !== 'undefined') {
  for (const type of ['pointerdown', 'touchend', 'keydown'] as const) {
    document.addEventListener(type, unlockVoice, { capture: true, passive: true });
  }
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
      // The plugin picks voices by their place in its list, so the chosen voice is looked up each time.
      const voice = settings.voiceId
        ? allNativeVoices().then((voices) => {
          const index = voices.findIndex((v) => (v.voiceURI || v.name) === settings.voiceId);
          return index >= 0 ? index : undefined;
        })
        : Promise.resolve(undefined);
      void voice.then((index) => TextToSpeech.speak({
        text,
        lang: LANG,
        rate: settings.rate,
        volume: settings.volume,
        category: 'playback',
        ...(index === undefined ? {} : { voice: index }),
      })).then(finish, finish);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANG;
    const voice = swedishVoice();
    if (voice) utterance.voice = voice;
    // Chrome and Safari can stall the queue after a pause; resume keeps it moving.
    window.speechSynthesis.resume?.();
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
