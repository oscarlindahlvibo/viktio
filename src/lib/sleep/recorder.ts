import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ringNow } from '@/lib/alarm/ring';
import type { Alarm } from '@/lib/alarm/contract';
import { activityLevel, estimateStages, shouldWake, WINDOW_MS } from './model';
import { saveDraft, writeDraft, type Draft } from './storage';
import { listenMotion, listenSound } from './sensors';
export const SLEEP_NOTIFICATION_ID = 630030;
export type Wake = { alarm: Alarm; at: Date; custom: boolean };
export async function scheduleWake(wake: Wake | null) {
  if (!wake?.custom || !Capacitor.isNativePlatform()) return;
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') throw new Error('Tillåt notiser för att schemalägga din väckning.');
  await LocalNotifications.schedule({ notifications: [{ id: SLEEP_NOTIFICATION_ID, title: 'Dags att vakna', body: 'Öppna Viktio för din morgonsammanfattning.', schedule: { at: wake.at, allowWhileIdle: true } }] });
}
export async function cancelWake(wake: Wake | null) {
  if (wake?.custom && Capacitor.isNativePlatform()) await LocalNotifications.cancel({ notifications: [{ id: SLEEP_NOTIFICATION_ID }] });
}
export class SleepRecorder {
  private movement: number[] = [];
  private soundSum = 0; private soundCount = 0; private peaks = 0; private lastPeak = -Infinity;
  private stopMotion?: () => void; private stopSound?: () => void;
  private timer?: number; private removeApp?: () => void;
  private queue = Promise.resolve(); private running = false; private disposed = false; private rang = false; private ringing = false;
  constructor(public draft: Draft, private wake: Wake | null, private changed: (message?: string) => void) {}
  private checkpoint() {
    try { writeDraft(this.draft); } catch { this.changed('Lokal lagring är full eller blockerad. Avsluta och försök spara igen.'); }
    const snapshot = structuredClone(this.draft);
    this.queue = this.queue.then(() => saveDraft(snapshot)).catch(() => this.changed('Natten finns på enheten. Serversparandet misslyckades; försök igen i sammanfattningen.'));
  }
  async start(sound: boolean) {
    if (this.running) return;
    if (this.disposed) throw new Error('Nattläget har stängts.');
    try {
      await KeepAwake.keepAwake();
      if (this.disposed) throw new Error('Nattläget har stängts.');
      this.stopMotion = await listenMotion(x => { this.movement.push(x); });
      if (sound) this.stopSound = await listenSound(x => {
        this.soundSum += x; this.soundCount++;
        if (x >= 0.12 && Date.now() - this.lastPeak >= 2000) { this.peaks++; this.lastPeak = Date.now(); }
      });
      if (this.disposed) throw new Error('Nattläget har stängts.');
      if (document.hidden) throw new Error('Låt appen vara öppen för att starta mätningen.');
      const now = Date.now();
      if (now > this.draft.last) this.draft.windows.push({ at: this.draft.last, duration: now - this.draft.last, activity: null, sound: null, peaks: 0 });
      this.draft.last = now; this.running = true;
      window.addEventListener('pagehide', this.pause);
      document.addEventListener('visibilitychange', this.visibility);
      const listener = await App.addListener('appStateChange', state => { if (!state.isActive) this.pause(); });
      if (!this.running || this.disposed) { await listener.remove(); return; }
      this.removeApp = () => { void listener.remove(); };
      this.timer = window.setInterval(() => { void this.tick(); }, 1000);
      this.checkpoint(); this.changed();
    } catch (error) { this.release(); throw error; }
  }
  private visibility = () => { if (document.hidden) this.pause(); };
  private flush(now: number) {
    const elapsed = now - this.draft.last;
    if (elapsed <= 0) return;
    // Timer throttling is a measurement gap, never a long stillness epoch.
    this.draft.windows.push({ at: this.draft.last, duration: elapsed,
      activity: elapsed > WINDOW_MS * 2 || this.movement.length < 2 ? null : activityLevel(this.movement),
      sound: this.soundCount ? this.soundSum / this.soundCount : null, peaks: this.peaks });
    this.draft.last = now; this.movement = []; this.soundSum = 0; this.soundCount = 0; this.peaks = 0;
  }
  private async tick() {
    if (!this.running) return;
    const now = Date.now();
    if (now - this.draft.last >= WINDOW_MS) { this.flush(now); this.checkpoint(); this.changed(); }
    if (!this.wake || this.rang || this.ringing) return;
    const stages = estimateStages(this.draft.windows);
    if (shouldWake(stages, this.wake.at.getTime(), now, this.wake.alarm.smartWindowMin)) {
      this.ringing = true;
      try {
        await ringNow(this.wake.alarm, now >= this.wake.at.getTime() ? 'scheduled' : 'smart');
        this.rang = true;
        await cancelWake(this.wake).catch(() => this.changed('Väckningen har startat, men reservnotisen kunde inte tas bort.'));
      } catch { this.changed('Väckningen kunde inte starta. Kontrollera ditt vanliga larm.'); }
      finally { this.ringing = false; }
    }
  }
  private release() {
    this.running = false; clearInterval(this.timer); this.stopMotion?.(); this.stopSound?.(); this.removeApp?.();
    this.stopMotion = undefined; this.stopSound = undefined; this.removeApp = undefined;
    window.removeEventListener('pagehide', this.pause); document.removeEventListener('visibilitychange', this.visibility);
    void KeepAwake.allowSleep().catch(() => undefined);
  }
  pause = () => {
    if (!this.running) return;
    this.flush(Date.now()); this.release(); this.checkpoint();
    this.changed('Mätningen har pausats. Tiden tills du fortsätter visas som en lucka.');
  };
  async finish() {
    const now = Date.now();
    if (this.running) this.flush(now);
    else if (now > this.draft.last) { this.draft.windows.push({ at: this.draft.last, duration: now - this.draft.last, activity: null, sound: null, peaks: 0 }); this.draft.last = now; }
    this.release(); this.draft.completed = true; writeDraft(this.draft);
    await this.queue; await saveDraft(this.draft); await cancelWake(this.wake);
  }
  dispose() { this.disposed = true; this.pause(); this.release(); }
  get active() { return this.running; }
}
