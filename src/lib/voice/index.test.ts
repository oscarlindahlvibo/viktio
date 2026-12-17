import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { speak, stopSpeaking, writeVoiceSettings } from './index';

const platform = vi.hoisted(() => ({ native: false, stop: vi.fn(), speak: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => platform.native } }));
vi.mock('@capacitor-community/text-to-speech', () => ({ TextToSpeech: platform }));

class Utterance {
  onend?: () => void;
  constructor(readonly text: string) {}
}

const web = { speak: vi.fn<(utterance: Utterance) => void>(), cancel: vi.fn() };

beforeEach(async () => {
  platform.native = false;
  const settings = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => settings.get(key) ?? null,
    setItem: (key: string, value: string) => settings.set(key, value),
  });
  vi.stubGlobal('window', { speechSynthesis: web });
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
  writeVoiceSettings({ enabled: true, volume: 1, rate: 1 });
  await stopSpeaking();
  vi.clearAllMocks();
  platform.speak.mockResolvedValue(undefined);
});

afterEach(async () => {
  await stopSpeaking();
  vi.unstubAllGlobals();
});

describe('shared voice', () => {
  it('releases cancelled web speech and drops queued phrases before playing an interrupt', async () => {
    const current = speak('Första.');
    await vi.waitFor(() => expect(web.speak).toHaveBeenCalledTimes(1));
    const queued = speak('Inaktuell.');
    const interrupt = speak('Tio sekunder kvar.', { interrupt: true });
    await Promise.all([current, queued]);
    await vi.waitFor(() => expect(web.speak).toHaveBeenCalledTimes(2));
    expect(web.speak.mock.calls.map(([utterance]) => utterance.text)).toEqual(['Första.', 'Tio sekunder kvar.']);
    web.speak.mock.calls[1][0].onend?.();
    await interrupt;
  });

  it('releases cancelled native speech and waits for stop before starting a replacement', async () => {
    platform.native = true;
    platform.speak.mockImplementationOnce(() => new Promise(() => {}));
    const current = speak('Första.');
    await vi.waitFor(() => expect(platform.speak).toHaveBeenCalledOnce());
    let stopped: () => void = () => {};
    platform.stop.mockImplementationOnce(() => new Promise<void>((resolve) => { stopped = resolve; }));
    const interrupt = speak('Setet är klart.', { interrupt: true });
    await vi.waitFor(() => expect(platform.stop).toHaveBeenCalledOnce());
    expect(platform.speak).toHaveBeenCalledOnce();
    await current;
    stopped();
    await interrupt;
    expect(platform.speak).toHaveBeenCalledWith(expect.objectContaining({
      text: 'Setet är klart.', lang: 'sv-SE', category: 'playback',
    }));
  });

  it('checks changed settings before playing a queued phrase', async () => {
    const first = speak('Börja.');
    await vi.waitFor(() => expect(web.speak).toHaveBeenCalledOnce());
    const queued = speak('Vila.');
    writeVoiceSettings({ enabled: false });
    web.speak.mock.calls[0][0].onend?.();
    await Promise.all([first, queued]);
    expect(web.speak).toHaveBeenCalledOnce();
  });
});
