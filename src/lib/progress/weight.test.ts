import { describe, expect, it } from 'vitest';
import { shiftLocalDate } from '@/lib/dates';
import { dayNumber, forecastWeightGoal, weightGoalProgress, weightTrend } from './weight';

const today = '2026-12-17';
const weights = (pairs: [number, number][]) => pairs.map(([daysAgo, value]) => ({ date: shiftLocalDate(today, -daysAgo), value }));

describe('viktkurva', () => {
  it('visar varje mätning och viktar varje dag lika i det glidande snittet', () => {
    const data = weights([[5, 85], [4, 82], [4, 84], [0, 80]]);
    expect(weightTrend(data, today, 1).data).toEqual([
      { x: dayNumber(data[0].date), weight: 85, average: null },
      { x: dayNumber(data[1].date), weight: 82, average: 84 },
      { x: dayNumber(data[2].date), weight: 84, average: 84 },
      { x: dayNumber(today), weight: 80, average: 248 / 3 },
    ]);
  });

  it('avgränsar kalenderperioder, tar med äldre värden i snittet och utesluter framtida rader', () => {
    const data = weights([[35, 85], [29, 82], [0, 81], [-1, 200]]);
    const month = weightTrend(data, today, 1);
    expect(month.domain).toEqual([dayNumber('2026-11-17'), dayNumber(today)]);
    expect(month.data.map(({ average }) => average)).toEqual([83.5, null]);
    expect(weightTrend(data, today, 'all').data).toHaveLength(3);
    expect(weightTrend([], today, 6).data).toEqual([]);
  });

  it('visar trend vid veckovisa mätningar och börjar om efter uppehåll', () => {
    const result = weightTrend(weights([[29, 82], [22, 81], [2, 80], [0, 79]]), today, 1);
    expect(result.data.map(({ average }) => average)).toEqual([null, 81.5, null, 79.5]);
  });
});

describe('viktmål och prognos', () => {
  const valid = weights([[42, 90], [35, 89.5], [28, 89], [21, 88.5], [14, 88], [7, 87.5], [0, 87]]);

  it('räknar kilo kvar och begränsar stapeln i båda riktningarna', () => {
    expect(weightGoalProgress(90, 87, 85)).toEqual({ remaining: 2, percent: 60 });
    expect(weightGoalProgress(90, 91, 85)).toEqual({ remaining: 6, percent: 0 });
    expect(weightGoalProgress(90, 84, 85)).toEqual({ remaining: 0, percent: 100 });
    expect(weightGoalProgress(80, 84, 88)).toEqual({ remaining: 4, percent: 50 });
    expect(weightGoalProgress(85, 85, 85)).toEqual({ remaining: 0, percent: 100 });
  });

  it('uppskattar måldatum från lutningen under de senaste sex veckorna', () => {
    const gain = valid.map(({ date, value }) => ({ date, value: 172 - value }));
    expect(forecastWeightGoal([...weights([[70, 50]]), ...valid], 87, 85, 90, today)).toBe('2027-01-14');
    expect(forecastWeightGoal(gain, 85, 87, 82, today)).toBe('2027-01-14');
  });

  it('avstår vid få dagar, kort tidsrymd, uppehåll eller gamla mätningar', () => {
    expect(forecastWeightGoal(valid.slice(-4), 87, 85, 90, today)).toBeNull();
    expect(forecastWeightGoal(weights([[20, 90], [16, 89], [12, 88.6], [5, 87.5], [0, 87]]), 87, 85, 90, today)).toBeNull();
    expect(forecastWeightGoal(valid.filter((_, i) => i !== 2 && i !== 3), 87, 85, 90, today)).toBeNull();
    expect(forecastWeightGoal(valid.slice(0, -2), 88, 85, 90, today)).toBeNull();
  });

  it('avstår vid viktuppgång mot lägre mål, mycket svag trend eller nått mål', () => {
    const rising = valid.map(({ date, value }) => ({ date, value: 179 - value }));
    const steady = valid.map(({ date }) => ({ date, value: 89 }));
    expect(forecastWeightGoal(rising, 92, 85, 90, today)).toBeNull();
    expect(forecastWeightGoal(steady, 89, 85, 90, today)).toBeNull();
    expect(forecastWeightGoal(valid, 87, 55, 90, today)).toBeNull();
    expect(forecastWeightGoal(valid, 87, 87, 90, today)).toBeNull();
  });
});
