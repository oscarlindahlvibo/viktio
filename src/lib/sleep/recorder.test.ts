import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ save: vi.fn(), write: vi.fn(), ring: vi.fn(), keep: vi.fn(), allow: vi.fn(), stopMotion: vi.fn(), stopSound: vi.fn(), schedule: vi.fn(), cancel: vi.fn(), permission: vi.fn(), native: vi.fn(), sample: undefined as undefined | ((n: number) => void), sound: undefined as undefined | ((n: number) => void) }));
vi.mock('./storage', () => ({ saveDraft: mocks.save, writeDraft: mocks.write }));
vi.mock('./sensors', () => ({ listenMotion: vi.fn(async cb => { mocks.sample = cb; return mocks.stopMotion; }), listenSound: vi.fn(async cb => { mocks.sound = cb; return mocks.stopSound; }) }));
vi.mock('@/lib/alarm/ring', () => ({ ringNow: mocks.ring }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: mocks.native } }));
vi.mock('@capacitor-community/keep-awake', () => ({ KeepAwake: { keepAwake: mocks.keep, allowSleep: mocks.allow } }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: { requestPermissions: mocks.permission, schedule: mocks.schedule, cancel: mocks.cancel } }));
vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn(async () => ({ remove: vi.fn() })) } }));
import { SleepRecorder, scheduleWake, type Wake } from './recorder';
const alarm: Wake = { alarm: { id: 'a', time: '07:00', label: '', days: [], enabled: true, smartWindowMin: 10, mission: { kind: 'none' }, sound: 'default', snoozeMin: 0, rampSec: 0 }, at: new Date(600_000), custom: true };
const create = (wake: Wake | null = null) => new SleepRecorder({ id: 's', userId: 'u', start: 0, last: 0, windows: [], completed: false }, wake, vi.fn());
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(0); vi.clearAllMocks();
  mocks.keep.mockResolvedValue(undefined); mocks.allow.mockResolvedValue(undefined); mocks.save.mockResolvedValue(undefined); mocks.ring.mockResolvedValue(undefined);
  mocks.native.mockReturnValue(false); mocks.permission.mockResolvedValue({ display: 'granted' });
  mocks.schedule.mockResolvedValue(undefined); mocks.cancel.mockResolvedValue(undefined);
  const win = new EventTarget(); Object.assign(win, { setInterval, clearInterval });
  vi.stubGlobal('window', win); const doc = new EventTarget(); Object.assign(doc, { hidden: false }); vi.stubGlobal('document', doc);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
describe('nattmätarens livscykel', () => {
  it('sparar fönster, pausar på pagehide och visar tiden fram till återstart som lucka', async () => {
    const r = create(); await r.start(false); mocks.sample?.(0); mocks.sample?.(0);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(r.draft.windows[0].activity).toBe(0);
    window.dispatchEvent(new Event('pagehide'));
    expect(r.active).toBe(false); expect(mocks.stopMotion).toHaveBeenCalledTimes(1); expect(mocks.allow).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000); await r.start(false);
    expect(r.draft.windows.at(-1)).toMatchObject({ activity: null, duration: 60_000 });
    await r.finish(); expect(r.draft.completed).toBe(true); expect(mocks.save).toHaveBeenLastCalledWith(expect.objectContaining({ completed: true }));
  });
  it('släpper resurser även om sidan stängs medan skärmbehörigheten väntar', async () => {
    let grant!: () => void; mocks.keep.mockReturnValue(new Promise<void>(resolve => { grant = resolve; }));
    const r = create(); const starting = r.start(false); r.dispose(); grant();
    await expect(starting).rejects.toThrow('stängts'); expect(r.active).toBe(false); expect(mocks.allow).toHaveBeenCalled();
  });
  it('gör ett långt timeravbrott till lucka och mäter aldrig sömn utan rörelsedata', async () => {
    const r = create(); await r.start(false); vi.setSystemTime(120_000); await vi.advanceTimersByTimeAsync(1000);
    expect(r.draft.windows[0].activity).toBeNull(); await r.finish();
  });
  it('sparar bara ljudnivå och antal toppar, och stoppar mikrofonen', async () => {
    const r = create(); await r.start(true); mocks.sound?.(0.5); mocks.sound?.(0.5);
    await vi.advanceTimersByTimeAsync(3000); mocks.sound?.(0.5); mocks.sample?.(0.1); mocks.sample?.(0.1);
    await vi.advanceTimersByTimeAsync(27_000);
    expect(r.draft.windows[0]).toMatchObject({ sound: 0.5, peaks: 2 });
    await r.finish(); expect(mocks.stopSound).toHaveBeenCalledTimes(1);
  });
  it('ringer smart en gång efter tre minuter och återkallar egen reservnotis', async () => {
    mocks.native.mockReturnValue(true); const r = create(alarm); await r.start(false);
    for (let i = 0; i < 6; i++) { mocks.sample?.(0.1); mocks.sample?.(0.1); await vi.advanceTimersByTimeAsync(30_000); }
    expect(mocks.ring).toHaveBeenCalledExactlyOnceWith(alarm.alarm, 'smart'); expect(mocks.cancel).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(30_000); expect(mocks.ring).toHaveBeenCalledTimes(1); await r.finish();
  });
  it('ringer på utsatt tid även med bara luckor', async () => {
    const r = create({ ...alarm, at: new Date(30_000) }); await r.start(false); await vi.advanceTimersByTimeAsync(30_000);
    expect(mocks.ring).toHaveBeenCalledExactlyOnceWith(alarm.alarm, 'scheduled'); await r.finish();
  });
  it('kräver notisbehörighet för en egen mobilväckning', async () => {
    mocks.native.mockReturnValue(true); mocks.permission.mockResolvedValue({ display: 'denied' });
    await expect(scheduleWake(alarm)).rejects.toThrow('Tillåt notiser'); expect(mocks.schedule).not.toHaveBeenCalled();
  });
  it('behåller slutlig lokal kontrollpunkt om serversparandet misslyckas', async () => {
    const r = create(); await r.start(false); await Promise.resolve(); mocks.save.mockRejectedValue(new Error('offline'));
    await expect(r.finish()).rejects.toThrow('offline');
    expect(mocks.write).toHaveBeenLastCalledWith(expect.objectContaining({ completed: true })); expect(r.active).toBe(false);
  });
});
