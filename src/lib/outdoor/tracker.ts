import { crossedKilometers, elevationChange, haversine, type Fix, type OutdoorActivity, type Route, type Split } from './math';

const maxSpeed: Record<OutdoorActivity, number> = { walk: 3.5, run: 10, bike: 30 };
export const GPS_GAP_MS = 30_000;

export type Track = {
  route: Route;
  position: Fix | null;
  anchor: Fix | null;
  altitude: number | null;
  elevation: number | null;
  meters: number;
  seconds: number;
  stillSince: number | null;
  autoPaused: boolean;
  splits: Split[];
  lastSplitAt: number;
  speed: { meters: number; seconds: number }[];
};

export function newTrack(): Track {
  return {
    route: [], position: null, anchor: null, altitude: null, elevation: null, meters: 0,
    seconds: 0, stillSince: null, autoPaused: false, splits: [], lastSplitAt: 0, speed: [],
  };
}

export function breakTrack(track: Track): Track {
  return { ...track, anchor: null, altitude: null, stillSince: null, autoPaused: false, speed: [] };
}

export function recordFix(track: Track, fix: Fix, activity: OutdoorActivity, autoPause: boolean): Track {
  const [lon, lat] = fix.coordinate;
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90 ||
      !Number.isFinite(fix.accuracy) || fix.accuracy < 0 || fix.accuracy > 28 ||
      !Number.isFinite(fix.time) || fix.time <= (track.position?.time ?? 0)) return track;

  const latest = track.position;
  const anchor = track.anchor;
  const delta = latest ? (fix.time - latest.time) / 1000 : 0;
  if (!anchor || !latest || delta * 1000 > GPS_GAP_MS) {
    const altitude = elevationChange(null, fix).reference;
    return {
      ...breakTrack(track), position: fix, anchor: fix, altitude,
      elevation: altitude === null ? track.elevation : (track.elevation ?? 0),
      route: [...track.route, [fix.coordinate]],
    };
  }

  const step = haversine(latest.coordinate, fix.coordinate);
  const uncertainty = Math.hypot(latest.accuracy, fix.accuracy);
  if (step > maxSpeed[activity] * delta + Math.min(uncertainty, 12)) return track;

  const distance = haversine(anchor.coordinate, fix.coordinate);
  const moved = distance >= Math.max(5, Math.hypot(anchor.accuracy, fix.accuracy) * 0.85);
  if (!moved) {
    const stillSince = track.stillSince ?? latest.time;
    const autoPaused = autoPause && fix.time - stillSince >= 8000;
    return {
      ...track, position: fix, stillSince, autoPaused,
      seconds: track.seconds + (autoPause ? 0 : delta),
      speed: autoPaused ? [] : track.speed,
    };
  }

  // Include short intervals between movement fixes. After a stop, count from the last fix.
  const speedSeconds = track.autoPaused ? delta : (fix.time - anchor.time) / 1000;
  const seconds = autoPause ? speedSeconds : delta;
  const altitude = elevationChange(track.altitude, fix);
  const split = crossedKilometers(track.meters, track.seconds, distance, seconds, track.lastSplitAt);
  const segment = track.route[track.route.length - 1];
  return {
    ...track,
    position: fix, anchor: fix, altitude: altitude.reference,
    elevation: altitude.reference === null ? track.elevation : (track.elevation ?? 0) + altitude.gain,
    route: [...track.route.slice(0, -1), [...segment, fix.coordinate]],
    meters: track.meters + distance, seconds: track.seconds + seconds, stillSince: null, autoPaused: false,
    splits: split.splits.length ? [...track.splits, ...split.splits] : track.splits,
    lastSplitAt: split.lastSplitAt,
    speed: [...track.speed.slice(-4), { meters: distance, seconds: speedSeconds }],
  };
}
