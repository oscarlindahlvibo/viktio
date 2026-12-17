import { estimateKcal, metFor } from '@/lib/activity';

export const outdoorActivities = {
  walk: 'Promenad',
  run: 'Löpning',
  bike: 'Cykling',
} as const;

export type OutdoorActivity = keyof typeof outdoorActivities;
export type Coordinate = [longitude: number, latitude: number];
export type Route = Coordinate[][];
export type Split = { kilometer: number; seconds: number };
export type Fix = {
  coordinate: Coordinate;
  time: number;
  accuracy: number;
  altitude: number | null;
  altitudeAccuracy: number | null;
};

const radians = Math.PI / 180;
const metersPerDegree = 6371000 * radians;
const longitudeDelta = (delta: number) => ((delta + 540) % 360) - 180;

export function haversine([lon1, lat1]: Coordinate, [lon2, lat2]: Coordinate) {
  const a = Math.sin((lat2 - lat1) * radians / 2) ** 2 +
    Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin(longitudeDelta(lon2 - lon1) * radians / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, a)));
}

export function secondsPerKm(meters: number, seconds: number) {
  return meters > 0 && seconds > 0 ? seconds * 1000 / meters : null;
}

export function kmPerHour(meters: number, seconds: number) {
  return seconds > 0 ? meters * 3.6 / seconds : 0;
}

export function crossedKilometers(meters: number, seconds: number, addedMeters: number, addedSeconds: number, lastSplitAt: number) {
  const splits: Split[] = [];
  for (let km = Math.floor(meters / 1000) + 1; km * 1000 <= meters + addedMeters; km++) {
    const at = seconds + addedSeconds * (km * 1000 - meters) / addedMeters;
    splits.push({ kilometer: km, seconds: at - lastSplitAt });
    lastSplitAt = at;
  }
  return { splits, lastSplitAt };
}

// Ignore vertical jitter until the change exceeds the reported uncertainty.
export function elevationChange(reference: number | null, fix: Fix) {
  const { altitude, altitudeAccuracy } = fix;
  if (altitude === null || !Number.isFinite(altitude) ||
      (altitudeAccuracy !== null && (!Number.isFinite(altitudeAccuracy) || altitudeAccuracy < 0 || altitudeAccuracy > 20))) {
    return { reference, gain: 0 };
  }
  if (reference === null) return { reference: altitude, gain: 0 };
  const change = altitude - reference;
  return Math.abs(change) >= Math.max(4, altitudeAccuracy ?? 8)
    ? { reference: altitude, gain: Math.max(0, change) }
    : { reference, gain: 0 };
}

// Approximate speed bands from the Adult Compendium of Physical Activities.
export function outdoorKcal(activity: OutdoorActivity, meters: number, seconds: number, weightKg: number) {
  const speed = kmPerHour(meters, seconds);
  let met: number = metFor(outdoorActivities[activity]);
  if (activity === 'walk') met = speed < 3.2 ? 2.8 : speed < 5.6 ? 3.8 : 4.8;
  if (activity === 'run') met = speed < 8 ? 6.5 : speed < 10 ? 8.5 : speed < 12 ? 9.3 : 11;
  if (activity === 'bike') met = speed < 16 ? 4 : speed < 19 ? 6.8 : speed < 22.5 ? 8 : 10;
  return estimateKcal(met, weightKg, seconds / 60);
}

function distanceToLine(point: Coordinate, start: Coordinate, end: Coordinate) {
  const scale = metersPerDegree * Math.cos(start[1] * radians);
  const x = longitudeDelta(point[0] - start[0]) * scale;
  const y = (point[1] - start[1]) * metersPerDegree;
  const dx = longitudeDelta(end[0] - start[0]) * scale;
  const dy = (end[1] - start[1]) * metersPerDegree;
  const fraction = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - dx * fraction, y - dy * fraction);
}

export function douglasPeucker(points: Coordinate[], tolerance: number): Coordinate[] {
  if (points.length <= 2) return points.slice();
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const pending = [[0, points.length - 1]];
  while (pending.length) {
    const [start, end] = pending.pop()!;
    let furthest = -1;
    let distance = tolerance;
    for (let i = start + 1; i < end; i++) {
      const candidate = distanceToLine(points[i], points[start], points[end]);
      if (candidate > distance) {
        furthest = i;
        distance = candidate;
      }
    }
    if (furthest >= 0) {
      keep[furthest] = 1;
      pending.push([start, furthest], [furthest, end]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

export function simplifyRoute(route: Route, maxPoints = 1000): Route {
  // Preserve gaps. If gaps alone exceed the budget, keep the longest segments.
  const selected = route.map((points, index) => ({ points, index }))
    .filter(({ points }) => points.length > 0)
    .sort((a, b) => b.points.length - a.points.length);
  let budget = maxPoints;
  const kept = selected.filter(({ points }) => {
    const minimum = Math.min(points.length, 2);
    if (budget < minimum) return false;
    budget -= minimum;
    return true;
  }).sort((a, b) => a.index - b.index);
  let tolerance = 3;
  while (true) {
    const result = kept.map(({ points }) => douglasPeucker(points, tolerance));
    if (result.reduce((total, points) => total + points.length, 0) <= maxPoints) return result;
    tolerance *= 2;
  }
}
