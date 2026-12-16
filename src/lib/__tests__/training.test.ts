import { describe, expect, it } from 'vitest';
import { advanceTrainingClock, estimatedOneRepMax, PROGRAMS, sessionMet, suggestWeight, topOfRange } from '../training';

describe('training', () => {
  it('reads the top of a rep range', () => {
    expect(topOfRange('8–12')).toBe(12);
    expect(topOfRange('15')).toBe(15);
  });

  it('increases only after two complete sessions at the same weight and rep target', () => {
    const complete = (weight: number, reps = 12) => ({
      completedAsPlanned: true,
      sets: [{ reps, weight_kg: weight }, { reps, weight_kg: weight }],
    });
    const good = complete(20);
    const partial = { ...good, completedAsPlanned: false };
    const oneSet = { ...good, sets: good.sets.slice(0, 1) };
    const mixed = { ...good, sets: [good.sets[0], { ...good.sets[1], weight_kg: 15 }] };

    expect(suggestWeight([good], '8–12', 2)).toBe(20);
    expect(suggestWeight([good, partial], '8–12', 2)).toBe(20);
    expect(suggestWeight([good, oneSet], '8–12', 2)).toBe(20);
    expect(suggestWeight([good, mixed], '8–12', 2)).toBe(20);
    expect(suggestWeight([good, complete(18)], '8–12', 2)).toBe(20);
    expect(suggestWeight([good, complete(20, 10)], '8–12', 2)).toBe(20);
    expect(suggestWeight([good, good], '8–12', 2)).toBe(21);
    expect(suggestWeight([complete(60), complete(60)], '8–12', 2)).toBe(62.5);
    expect(suggestWeight([], '8–12', 2)).toBeNull();
  });

  it('separates set rest and manual pause from active time across checkpoints', () => {
    const initial = { activeMs: 2000, pausedMs: 3000, checkpoint: 10000 };
    const rest = advanceTrainingClock(initial, 14000, false, 13000);
    expect(rest).toEqual({ activeMs: 3000, pausedMs: 6000, checkpoint: 14000 });
    const paused = advanceTrainingClock(rest, 20000, true);
    expect(paused).toEqual({ activeMs: 3000, pausedMs: 12000, checkpoint: 20000 });
    const reopened = advanceTrainingClock({ ...paused, checkpoint: 91000000 }, 91001000, false);
    expect(reopened).toEqual({ activeMs: 4000, pausedMs: 12000, checkpoint: 91001000 });
  });

  it('estimates a one-rep max', () => {
    expect(estimatedOneRepMax(100, 1)).toBeCloseTo(103.3, 1);
    expect(estimatedOneRepMax(80, 10)).toBeGreaterThan(estimatedOneRepMax(90, 3));
  });

  it('raises MET for interval-heavy sessions', () => {
    expect(sessionMet(['strength', 'strength'])).toBe(5);
    expect(sessionMet(['hiit', 'hiit'])).toBe(8);
  });

  it('has unique program keys with at least one day each', () => {
    expect(new Set(PROGRAMS.map((p) => p.key)).size).toBe(PROGRAMS.length);
    PROGRAMS.forEach((p) => expect(p.days.length).toBeGreaterThan(0));
  });
});
