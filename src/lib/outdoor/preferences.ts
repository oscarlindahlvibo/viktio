export type ReportInterval = 'km' | 'half' | 'time' | 'off';

type Preferences = { autoPause: boolean; keepAwake: boolean; reports: ReportInterval };
const defaults: Preferences = { autoPause: true, keepAwake: false, reports: 'km' };
const key = 'viktio.outdoor.settings';

export function readOutdoorPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    return {
      autoPause: typeof saved.autoPause === 'boolean' ? saved.autoPause : defaults.autoPause,
      keepAwake: typeof saved.keepAwake === 'boolean' ? saved.keepAwake : defaults.keepAwake,
      reports: ['km', 'half', 'time', 'off'].includes(saved.reports) ? saved.reports : defaults.reports,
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
