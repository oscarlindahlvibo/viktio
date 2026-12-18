import { kmPerHour, secondsPerKm, type OutdoorActivity } from './math';
import type { ReportInterval, ReportStat } from './preferences';
import type { Split } from './math';

export function clockTime(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const rest = String(total % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

export function distanceKm(meters: number) {
  return (Math.round(meters) / 1000).toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function pace(activity: OutdoorActivity, meters: number, seconds: number) {
  if (!meters || !seconds) return '–';
  return activity === 'bike'
    ? kmPerHour(meters, seconds).toLocaleString('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : clockTime(secondsPerKm(meters, seconds) ?? 0);
}

export function paceUnit(activity: OutdoorActivity) {
  return activity === 'bike' ? 'km/h' : 'min/km';
}

function spokenTime(seconds: number) {
  const whole = Math.round(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return [minutes === 1 ? 'En minut' : minutes > 1 ? `${minutes} minuter` : '',
    rest === 1 ? 'en sekund' : rest > 1 ? `${rest} sekunder` : ''].filter(Boolean).join(' ') || 'Noll sekunder';
}

function spokenPace(activity: OutdoorActivity, meters: number, seconds: number, label = activity === 'bike' ? 'Hastighet' : 'Tempo') {
  if (!meters || !seconds) return '';
  if (activity === 'bike') return ` ${label} ${pace(activity, meters, seconds)} kilometer i timmen.`;
  return ` ${label} ${spokenTime(secondsPerKm(meters, seconds) ?? 0)} per kilometer.`;
}

const MINUTES: Partial<Record<ReportInterval, number>> = { min1: 1, time: 5, min10: 10 };

export function reportStep(interval: ReportInterval, meters: number, seconds: number) {
  if (interval === 'km') return Math.floor(meters / 1000);
  if (interval === 'half') return Math.floor(meters / 500);
  const minutes = MINUTES[interval];
  return minutes ? Math.floor(seconds / (minutes * 60)) : 0;
}

export const DEFAULT_STATS: ReportStat[] = ['time', 'distance', 'avgPace'];

export function progressReport(interval: ReportInterval, step: number, activity: OutdoorActivity, meters: number, seconds: number,
  stats: ReportStat[] = DEFAULT_STATS, splits: Split[] = []) {
  const minutes = MINUTES[interval];
  const byTime = minutes !== undefined;
  const km = interval === 'half' ? step / 2 : step;
  const elapsed = (step * (minutes ?? 0));
  const milestone = byTime ? (elapsed === 1 ? 'En minut.' : `${elapsed} minuter.`)
    : km === 0.5 ? 'En halv kilometer.'
    : km === 1 ? 'En kilometer.' : `${km.toLocaleString('sv-SE')} kilometer.`;
  const parts = [milestone];
  // The milestone already says the time or distance, so it is not repeated.
  if (stats.includes('time') && !byTime) parts.push(`Tid ${spokenTime(seconds)}.`);
  if (stats.includes('distance') && byTime) parts.push(`Distans ${distanceKm(meters)} kilometer.`);
  let text = parts.join(' ');
  if (stats.includes('avgPace')) text += spokenPace(activity, meters, seconds, activity === 'bike' ? 'Snitthastighet' : 'Snittempo');
  const last = splits.at(-1);
  if (stats.includes('splitPace') && last) text += spokenPace(activity, 1000, last.seconds, 'Senaste kilometern');
  return text;
}

export function finishReport(activity: OutdoorActivity, meters: number, seconds: number) {
  return `Passet är avslutat. Distans ${distanceKm(meters)} kilometer. Rörlig tid ${spokenTime(seconds)}.${spokenPace(activity, meters, seconds)}`;
}
