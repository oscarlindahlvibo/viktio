import { Capacitor } from '@capacitor/core';
import { Haptics } from '@capacitor/haptics';
import { KeepAwake } from '@capacitor-community/keep-awake';
import type { Alarm } from './contract';
import { soundUrl } from './sounds';

let context: AudioContext | undefined;
const buffers = new Map<string, Promise<AudioBuffer>>();

function audioContext() {
  return context ??= new AudioContext();
}

// A user gesture can unlock audio for a later alarm in this page.
export function unlockAlarmAudio() {
  try {
    return audioContext().resume();
  } catch (error) {
    return Promise.reject(error);
  }
}

function tone(url: string) {
  let buffer = buffers.get(url);
  if (!buffer) {
    const pending = fetch(url).then((response) => {
      if (!response.ok) throw new Error('Ljudfilen kunde inte hämtas.');
      return response.arrayBuffer();
    }).then((bytes) => audioContext().decodeAudioData(bytes));
    buffers.set(url, pending);
    void pending.catch(() => buffers.delete(url));
    buffer = pending;
  }
  return buffer;
}

export function startAlarmSound(alarm: Pick<Alarm, 'sound' | 'rampSec'>, loop: boolean, onStatus: (playing: boolean) => void) {
  let disposed = false;
  let source: AudioBufferSourceNode | undefined;
  let gain: GainNode | undefined;
  let engine: AudioContext | undefined;
  const onState = () => { if (!disposed) onStatus(Boolean(source && engine?.state === 'running')); };

  try {
    engine = audioContext();
    const audio = engine;
    audio.addEventListener('statechange', onState);
    // resume() can remain pending until an interaction. Decode independently so we can report that.
    void audio.resume().catch(onState);
    void tone(soundUrl(alarm.sound)).then((buffer) => {
      if (disposed) return;
      source = audio.createBufferSource();
      gain = audio.createGain();
      const start = audio.currentTime;
      gain.gain.setValueAtTime(alarm.rampSec ? 0.12 : 1, start);
      if (alarm.rampSec) gain.gain.linearRampToValueAtTime(1, start + alarm.rampSec);
      source.buffer = buffer;
      source.loop = loop;
      source.connect(gain).connect(audio.destination);
      source.onended = () => {
        source = undefined;
        onState();
      };
      source.start();
      onState();
    }).catch(onState);
  } catch {
    onStatus(false);
  }

  return () => {
    disposed = true;
    engine?.removeEventListener('statechange', onState);
    source?.stop();
    source?.disconnect();
    gain?.disconnect();
  };
}

let wakeWork = Promise.resolve();

export function keepAlarmScreenAwake() {
  const request = () => {
    if (!document.hidden) wakeWork = wakeWork.then(() => KeepAwake.keepAwake()).catch(() => undefined);
  };
  request();
  document.addEventListener('visibilitychange', request);
  return () => {
    document.removeEventListener('visibilitychange', request);
    wakeWork = wakeWork.then(() => KeepAwake.allowSleep()).catch(() => undefined);
  };
}

export function vibrateAlarm() {
  const vibrate = () => {
    if (Capacitor.isNativePlatform()) void Haptics.vibrate({ duration: 420 }).catch(() => undefined);
    else navigator.vibrate?.(420);
  };
  vibrate();
  const interval = window.setInterval(vibrate, 2600);
  return () => {
    window.clearInterval(interval);
    if (!Capacitor.isNativePlatform()) navigator.vibrate?.(0);
  };
}
