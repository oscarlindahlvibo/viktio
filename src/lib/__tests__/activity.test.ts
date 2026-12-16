import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { activityPoints, earnedActivityPoints, estimateKcal, MAX_DAILY_ACTIVITY_POINTS, metFor, movementWeek, NO_ACTIVITY_BONUS, summarizeMovement } from '../activity';

describe('activity', () => {
  it('estimates calories from MET, weight and time', () => {
    expect(estimateKcal(metFor('Löpning'), 80, 30)).toBe(360);
    expect(estimateKcal(metFor('Löpning'), 60, 30)).toBeLessThan(estimateKcal(metFor('Löpning'), 80, 30));
    expect(estimateKcal(metFor('Promenad'), 80, 60, 'high')).toBeGreaterThan(estimateKcal(metFor('Promenad'), 80, 60));
  });

  it('preserves the historical food rate for legacy callers', () => {
    expect(activityPoints(360)).toBe(5.4);
  });

  it('caps earned points per day', () => {
    expect(earnedActivityPoints([{ bonus_points: 9 }, { bonus_points: 9 }])).toBe(MAX_DAILY_ACTIVITY_POINTS);
    expect(earnedActivityPoints([{ bonus_points: 2.5 }, { bonus_points: 1 }])).toBe(3.5);
  });
  it('counts Monday through Sunday across year boundaries', () => {
    expect(movementWeek('2027-01-03')).toEqual({ start: '2026-12-28', end: '2027-01-03' });
    expect(movementWeek('2027-01-04')).toEqual({ start: '2027-01-04', end: '2027-01-10' });
  });

  it('summarizes time and estimated energy regardless of old bonuses, without adding synced step estimates', () => {
    const rows = [
      { duration_min: 5, estimated_kcal: 21, source: 'manual', bonus_points: 12 },
      { duration_min: 15, estimated_kcal: 55, source: 'training', bonus_points: 7 },
      { duration_min: 0, estimated_kcal: 800, source: 'health_steps', bonus_points: 8 },
    ];
    expect(summarizeMovement(rows)).toEqual({ minutes: 20, kcal: 76 });
    expect(NO_ACTIVITY_BONUS).toBe(0);
  });

  it('keeps bonus points out of rendering and totals across the movement and routine views', () => {
    const files = [
      'components/training/activity-tab.tsx', 'components/training/movement-week-card.tsx',
      'components/training/starter-session.tsx', 'pages/app-traning-pass.tsx',
      'components/lifestyle-card.tsx', 'pages/app-livsstil.tsx', 'pages/app-utveckling.tsx',
    ];
    for (const file of files) {
      const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
      expect(source, file).not.toMatch(/earnedActivityPoints|activityPoints|\.bonus_points|summary\.points/);
      expect(source.replace(/bonus_points: NO_ACTIVITY_BONUS/g, ''), file).not.toContain('bonus_points');
    }
  });
});
