type Acceleration = { x: number | null; y: number | null; z: number | null };
type Vector = { x: number; y: number; z: number };

export const SHAKE_THRESHOLD = 12;
const RELEASE_THRESHOLD = 5;
const DEBOUNCE_MS = 260;
const GRAVITY_TIME_CONSTANT_MS = 160;

export function makeShakeDetector() {
  let gravity: Vector | undefined;
  let lastSample = -Infinity;
  let lastShake = -Infinity;
  let aboveThreshold = false;

  return (time: number, acceleration?: Acceleration | null, includingGravity?: Acceleration | null) => {
    const usable = (value?: Acceleration | null): value is Vector =>
      !!value && Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.z);
    const elapsed = time - lastSample;
    if (!Number.isFinite(time) || elapsed <= 0) return false;

    let strength: number;
    if (usable(acceleration)) {
      strength = Math.hypot(acceleration.x, acceleration.y, acceleration.z);
    } else if (usable(includingGravity)) {
      if (!gravity || elapsed > 500) gravity = { ...includingGravity };
      strength = Math.hypot(includingGravity.x - gravity.x, includingGravity.y - gravity.y, includingGravity.z - gravity.z);
      const alpha = 1 - Math.exp(-elapsed / GRAVITY_TIME_CONSTANT_MS);
      gravity.x += alpha * (includingGravity.x - gravity.x);
      gravity.y += alpha * (includingGravity.y - gravity.y);
      gravity.z += alpha * (includingGravity.z - gravity.z);
    } else {
      return false;
    }

    lastSample = time;
    if (strength < RELEASE_THRESHOLD) aboveThreshold = false;
    if (aboveThreshold || strength < SHAKE_THRESHOLD) return false;

    aboveThreshold = true;
    if (time - lastShake < DEBOUNCE_MS) return false;
    lastShake = time;
    return true;
  };
}
