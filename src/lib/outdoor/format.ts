import { kmPerHour, secondsPerKm, type OutdoorActivity } from './math';
import type { ReportInterval } from './preferences';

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

function spokenPace(activity: OutdoorActivity, meters: number, seconds: number) {
  if (!meters || !seconds) return '';
  if (activity === 'bike') return ` Hastighet ${pace(activity, meters, seconds)} kilometer i timmen.`;
  return ` Tempo ${spokenTime(secondsPerKm(meters, seconds) ?? 0)} per kilometer.`;
}

export function reportStep(interval: ReportInterval, meters: number, seconds: number) {
  if (interval === 'km') return Math.floor(meters / 1000);
  if (interval === 'half') return Math.floor(meters / 500);
  if (interval === 'time') return Math.floor(seconds / 300);
  return 0;
}

export function progressReport(interval: ReportInterval, step: number, activity: OutdoorActivity, meters: number, seconds: number) {
  const km = interval === 'half' ? step / 2 : step;
  const milestone = interval === 'time' ? `${step * 5} minuter.`
    : km === 0.5 ? 'En halv kilometer.'
    : km === 1 ? 'En kilometer.' : `${km.toLocaleString('sv-SE')} kilometer.`;
  return `${milestone} ${interval === 'time' ? `Distans ${distanceKm(meters)} kilometer.` : `Tid ${spokenTime(seconds)}.`}${spokenPace(activity, meters, seconds)}`;
}

export function finishReport(activity: OutdoorActivity, meters: number, seconds: number) {
  return `Passet är avslutat. Distans ${distanceKm(meters)} kilometer. Rörlig tid ${spokenTime(seconds)}.${spokenPace(activity, meters, seconds)}`;
}
