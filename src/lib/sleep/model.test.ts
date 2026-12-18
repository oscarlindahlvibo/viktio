import fixture from './__fixtures__/night.json';
import { describe, expect, it } from 'vitest';
import { activityLevel, averageClock, estimateStages, historySummary, metrics, nextTime, shouldWake, type SleepSession, type SleepWindow } from './model';
const epoch = (at: number, activity: number | null, sound: number | null = null): SleepWindow => ({ at, duration: 30_000, activity, sound, peaks: 0 });
describe('sömnuppskattning', () => {
  it('beräknar den syntetiska testnattens sammanfattning', () => {
    const m = metrics(fixture.stages as SleepSession['stages'], Date.parse(fixture.started_at), Date.parse(fixture.ended_at));
    expect(m.bed).toBe(480); expect(m.sleep).toBe(425); expect(m.quality).toBe(85); expect(m.awakenings).toBe(2); expect(m.latency).toBe(20);
  });
  it('aggregerar rörelse som RMS och skiljer noll från saknad data', () => {
    expect(activityLevel([3, 4])).toBeCloseTo(Math.sqrt(12.5)); expect(activityLevel([])).toBeNull(); expect(activityLevel([0])).toBe(0);
  });
  it('kräver sammanhängande stillhet före djupsömn och nollställer efter lucka', () => {
    const stages = estimateStages([0, 1, 2, 3].map(i => epoch(i * 30_000, 0.01)));
    expect(stages.map(s => s.phase)).toEqual(['awake', 'light', 'deep']);
    const gap = estimateStages([epoch(0, null), epoch(30_000, 0.01)]);
    expect(gap.map(s => s.phase)).toEqual(['gap', 'light']);
  });
  it('rörelse och ljud kan indikera vakenhet men ljud ersätter inte rörelse', () => {
    expect(estimateStages([epoch(0, 0.8)])[0].phase).toBe('awake');
    expect(estimateStages([epoch(0, 0.01, 0.5)])[0].phase).toBe('awake');
    expect(estimateStages([epoch(0, null, 0.5)])[0].phase).toBe('gap');
  });
  it('beräknar sömn, insomning, effektivitet och uppvaknanden utan att fylla luckor', () => {
    const stages = [{ at: 0, duration: 600_000, phase: 'awake' as const }, { at: 600_000, duration: 1_800_000, phase: 'light' as const }, { at: 2_400_000, duration: 300_000, phase: 'awake' as const }, { at: 2_700_000, duration: 600_000, phase: 'gap' as const }];
    const m = metrics(stages, 0, 3_300_000);
    expect(m.bed).toBe(55); expect(m.sleep).toBe(30); expect(m.latency).toBe(10); expect(m.awakenings).toBe(1); expect(m.efficiency).toBeCloseTo(30 / 55 * 100);
    expect(metrics([{ at: 0, duration: 3600_000, phase: 'gap' }], 0, 3600_000).quality).toBeNull();
  });
  it('begränsar kvalitet till 0–100 och visar inte kvalitet för mycket korta nätter', () => {
    expect(metrics([{ at: 0, duration: 480 * 60_000, phase: 'deep' }], 0, 480 * 60_000).quality).toBe(100);
    expect(metrics([{ at: 0, duration: 30_000, phase: 'deep' }], 0, 30_000).quality).toBeNull();
  });
  it('väcker först efter tre minuter lätt/vaken inom fönstret, alltid vid utsatt tid', () => {
    const stages = [{ at: 0, duration: 180_000, phase: 'light' as const }];
    expect(shouldWake(stages, 600_000, 180_000, 10)).toBe(true);
    expect(shouldWake(stages, 900_000, 180_000, 10)).toBe(false);
    expect(shouldWake(stages, 600_000, 180_000, 0)).toBe(false);
    expect(shouldWake([{ ...stages[0], phase: 'deep' }], 600_000, 180_000, 10)).toBe(false);
    expect(shouldWake(stages, 600_000, 240_000, 10)).toBe(false);
    expect(shouldWake([], 600_000, 600_000, 0)).toBe(true);
  });
  it('räknar nästa lokala väckning och medel runt midnatt', () => {
    expect(nextTime('07:00', new Date(2026, 11, 17, 8)).getDate()).toBe(18);
    expect(() => nextTime('24:00')).toThrow();
    expect(averageClock([23 * 60, 60])).toBe(0); expect(averageClock([])).toBeNull();
  });
  it('kräver fem olika dagar i varje tagggrupp och filtrerar ofullständiga nätter', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ completed: true, wake_date: `2026-12-${i + 1}`, started_at: '2026-12-01T22:00:00Z', ended_at: '2026-12-02T06:00:00Z', sleep_min: i < 5 ? 420 : 480, stages: [{ at: Date.parse('2026-12-01T22:00:00Z'), duration: 480 * 60_000, phase: 'light' }], tags: i < 5 ? ['Koffein'] : [] } as SleepSession));
    expect(historySummary(rows).associations[0].delta).toBe(-60);
    expect(historySummary(rows.slice(1)).associations).toHaveLength(0);
    expect(historySummary(rows.map(r => ({ ...r, completed: false }))).count).toBe(0);
    expect(historySummary(rows.map(r => ({ ...r, wake_date: '2026-12-01' }))).associations).toHaveLength(0);
  });
});
