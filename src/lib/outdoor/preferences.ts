export type ReportInterval = 'km' | 'half' | 'min1' | 'time' | 'min10' | 'off';
export type ReportStat = 'time' | 'distance' | 'avgPace' | 'splitPace';

export const REPORT_INTERVALS: [ReportInterval, string][] = [
  ['half', 'Varje halv km'], ['km', 'Varje km'], ['min1', 'Varje minut'], ['time', 'Var 5:e minut'], ['min10', 'Var 10:e minut'], ['off', 'Av'],
];
export const REPORT_STATS: [ReportStat, string][] = [
  ['time', 'Tid'], ['distance', 'Distans'], ['avgPace', 'Snittempo'], ['splitPace', 'Senaste km'],
];

export type Preferences = { autoPause: boolean; keepAwake: boolean; reports: ReportInterval; stats: ReportStat[] };
const defaults: Preferences = { autoPause: true, keepAwake: false, reports: 'km', stats: ['time', 'distance', 'avgPace'] };
const key = 'viktio.outdoor.settings';

export function readOutdoorPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    const stats = Array.isArray(saved.stats)
      ? REPORT_STATS.map(([id]) => id).filter((id) => saved.stats.includes(id))
      : defaults.stats;
    return {
      autoPause: typeof saved.autoPause === 'boolean' ? saved.autoPause : defaults.autoPause,
      keepAwake: typeof saved.keepAwake === 'boolean' ? saved.keepAwake : defaults.keepAwake,
      reports: REPORT_INTERVALS.some(([id]) => id === saved.reports) ? saved.reports : defaults.reports,
      stats,
    };
  } catch {
    return defaults;
  }
}

export function saveOutdoorPreferences(preferences: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(preferences));
  } catch {
    // The settings remain available for the current pass.
  }
}
