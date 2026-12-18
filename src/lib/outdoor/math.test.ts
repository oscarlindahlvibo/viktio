import { describe, expect, it } from 'vitest';
import { clockTime, pace, progressReport, reportStep } from './format';
import { crossedKilometers, douglasPeucker, elevationChange, haversine, outdoorKcal, secondsPerKm, simplifyRoute, type Coordinate, type Fix } from './math';
import { breakTrack, newTrack, recordFix } from './tracker';

const fix = (seconds: number, meters: number, overrides: Partial<Fix> = {}): Fix => ({
  time: (100 + seconds) * 1000,
  coordinate: [meters / 111194.9266, 0],
  accuracy: 3, altitude: null, altitudeAccuracy: null,
  ...overrides,
});

describe('matematik för utepass', () => {
  it('räknar haversineavstånd även över datumgränsen', () => {
    expect(haversine([18, 59], [18, 60])).toBeCloseTo(111194.93, 2);
    expect(haversine([179.99, 0], [-179.99, 0])).toBeCloseTo(2223.9, 1);
    expect(haversine([18, 59], [18, 59])).toBe(0);
  });

  it('räknar tempo, cykelhastighet och mer än en timmes pass', () => {
    expect(secondsPerKm(1200, 360)).toBe(300);
    expect(secondsPerKm(0, 360)).toBeNull();
    expect(pace('walk', 1200, 360)).toBe('5:00');
    expect(pace('bike', 1200, 180)).toBe('24,0');
    expect(pace('run', 250, 0)).toBe('–');
    expect(clockTime(3602)).toBe('1:00:02');
  });

  it('interpolerar varje kilometer även om ett steg passerar två gränser', () => {
    const split = crossedKilometers(900, 360, 1200, 480, 0);
    expect(split.splits).toEqual([{ kilometer: 1, seconds: 400 }, { kilometer: 2, seconds: 400 }]);
    expect(split.lastSplitAt).toBe(800);
    expect(crossedKilometers(2100, 840, 200, 80, 800).splits).toEqual([]);
  });

  it('filtrerar höjdbrus och räknar uppför efter en nedförsbacke', () => {
    const elevation = (baseline: number | null, altitude: number, accuracy = 4) =>
      elevationChange(baseline, fix(0, 0, { altitude, altitudeAccuracy: accuracy }));
    expect(elevation(null, 50)).toEqual({ reference: 50, gain: 0 });
    expect(elevation(50, 53)).toEqual({ reference: 50, gain: 0 });
    expect(elevation(50, 62, 25)).toEqual({ reference: 50, gain: 0 });
    expect(elevation(50, 62)).toEqual({ reference: 62, gain: 12 });
    expect(elevation(62, 44)).toEqual({ reference: 44, gain: 0 });
    expect(elevation(44, 58)).toEqual({ reference: 58, gain: 14 });
  });

  it('uppskattar kcal med vikt, rörlig tid och hastighetsband', () => {
    expect(outdoorKcal('walk', 4500, 3600, 80)).toBe(304);
    expect(outdoorKcal('walk', 6000, 3600, 80)).toBe(384);
    expect(outdoorKcal('bike', 12000, 1800, 70)).toBe(350);
    expect(outdoorKcal('run', 9000, 3600, 60)).toBe(510);
    expect(outdoorKcal('walk', 0, 0, 80)).toBe(0);
  });

  it('behåller hörn och ändpunkter med Douglas–Peucker samt begränsar hela rutten', () => {
    const straight: Coordinate[] = [[18, 59], [18, 59.0001], [18, 59.002]];
    const bent: Coordinate[] = [...straight, [18.001, 59.002]];
    expect(douglasPeucker(bent, 2)).toEqual([straight[0], straight[2], bent[3]]);
    const zigzag: Coordinate[] = Array.from({ length: 2400 }, (_, i) => [18 + i * 0.00001, 59 + (i % 2) * 0.0001]);
    const simplified = simplifyRoute([zigzag, straight]);
    expect(simplified.flat().length).toBeLessThanOrEqual(1000);
    expect(simplified[0].at(-1)).toEqual(zigzag.at(-1));
    expect(simplified[1]).toEqual([straight[0], straight[2]]);
    expect(simplifyRoute(Array.from({ length: 600 }, () => straight)).flat().length).toBeLessThanOrEqual(1000);
  });

  it('väljer rätt röstrapporttröskel och använder svenska enheter', () => {
    expect(reportStep('half', 1499, 60)).toBe(2);
    expect(reportStep('km', 1499, 60)).toBe(1);
    expect(reportStep('time', 0, 300)).toBe(1);
    expect(reportStep('off', 10000, 1200)).toBe(0);
    expect(progressReport('km', 1, 'run', 1000, 372)).toBe('En kilometer. Tid 6 minuter 12 sekunder. Snittempo 6 minuter 12 sekunder per kilometer.');
    expect(reportStep('min1', 0, 125)).toBe(2);
    expect(reportStep('min10', 0, 1199)).toBe(1);
    expect(progressReport('min10', 2, 'run', 3500, 1200, ['distance'])).toBe('20 minuter. Distans 3,50 kilometer.');
    expect(progressReport('km', 2, 'run', 2000, 700, ['splitPace'], [{ kilometer: 1, seconds: 360 }, { kilometer: 2, seconds: 340 }]))
      .toBe('2 kilometer. Senaste kilometern 5 minuter 40 sekunder per kilometer.');
    expect(progressReport('half', 1, 'walk', 500, 300, [])).toBe('En halv kilometer.');
    expect(progressReport('time', 1, 'bike', 2000, 300)).toContain('24,0 kilometer i timmen');
  });
});

describe('GPS-spårning', () => {
  it('avvisar dålig noggrannhet, gamla punkter och orimliga hopp', () => {
    const before = recordFix(newTrack(), fix(0, 0), 'walk', true);
    expect(recordFix(before, fix(1, 8, { accuracy: 29 }), 'walk', true)).toBe(before);
    expect(recordFix(before, fix(0, 4), 'walk', true)).toBe(before);
    expect(recordFix(before, fix(2, 200), 'walk', true)).toBe(before);
    const after = recordFix(before, fix(5, 7), 'walk', true);
    expect(after.meters).toBeCloseTo(7);
    expect(after.seconds).toBe(5);
  });

  it('autopausar vid stillastående och förlänger inte rörlig tid med pausen', () => {
    const points = [fix(0, 0), fix(5, 7), fix(10, 8), fix(14, 6), fix(20, 7)];
    const paused = points.reduce((track, point) => recordFix(track, point, 'walk', true), newTrack());
    expect(paused.autoPaused).toBe(true);
    expect(paused.seconds).toBe(5);
    expect(paused.meters).toBeCloseTo(7);
    const resumed = recordFix(paused, fix(25, 14), 'walk', true);
    expect(resumed.autoPaused).toBe(false);
    expect(resumed.seconds).toBe(10);
    expect(resumed.meters).toBeCloseTo(14);
    const unpaused = points.reduce((track, point) => recordFix(track, point, 'walk', false), newTrack());
    expect(unpaused.autoPaused).toBe(false);
    expect(unpaused.seconds).toBe(20);
    expect(unpaused.meters).toBeCloseTo(7);
  });

  it('bryter rutten vid manuell paus och vid längre GPS-bortfall', () => {
    const start = recordFix(newTrack(), fix(0, 0), 'walk', true);
    const moved = recordFix(start, fix(5, 7), 'walk', true);
    const resumed = recordFix(breakTrack(moved), fix(10, 50), 'walk', true);
    const recovered = recordFix(resumed, fix(45, 80), 'walk', true);
    expect(recovered.meters).toBeCloseTo(7);
    expect(recovered.seconds).toBe(5);
    expect(recovered.route.map((points) => points.length)).toEqual([2, 1, 1]);
  });
});
