import { Capacitor } from '@capacitor/core';
import { Motion } from '@capacitor/motion';
// Called directly from the start button to preserve iOS user activation.
export async function requestMotion() {
  if (typeof DeviceMotionEvent === 'undefined') throw new Error('Den här enheten saknar stöd för rörelsemätning.');
  const api = DeviceMotionEvent as typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> };
  if (api.requestPermission && await api.requestPermission() !== 'granted') throw new Error('Rörelsebehörighet behövs för nattläge.');
}
export async function listenMotion(sample: (value: number) => void) {
  let previous: number | null = null, last = 0;
  const handle = (a: { x: number | null; y: number | null; z: number | null } | null, gravity = false) => {
    if (!a || a.x == null || a.y == null || a.z == null || Date.now() - last < 100) return;
    last = Date.now();
    const magnitude = Math.hypot(a.x, a.y, a.z);
    if (!gravity) sample(magnitude);
    else if (previous != null) sample(Math.abs(magnitude - previous));
    previous = magnitude;
  };
  if (Capacitor.isNativePlatform()) {
    const listener = await Motion.addListener('accel', e => {
      const a = e.acceleration;
      if (a && a.x != null) handle(a); else handle(e.accelerationIncludingGravity, true);
    });
    return () => { void listener.remove(); };
  }
  const onMotion = (e: DeviceMotionEvent) => {
    if (e.acceleration?.x != null) handle(e.acceleration); else handle(e.accelerationIncludingGravity, true);
  };
  window.addEventListener('devicemotion', onMotion);
  return () => window.removeEventListener('devicemotion', onMotion);
}
export async function listenSound(sample: (rms: number) => void): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let context: AudioContext | undefined;
  try {
    context = new AudioContext();
    await context.resume();
    const source = context.createMediaStreamSource(stream), analyser = context.createAnalyser();
    analyser.fftSize = 512; source.connect(analyser);
    const buffer = new Float32Array(analyser.fftSize);
    const timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(buffer);
      sample(Math.sqrt(buffer.reduce((n, x) => n + x * x, 0) / buffer.length));
    }, 250);
    // No MediaRecorder, encoded audio, network stream or playback connection.
    return () => { clearInterval(timer); source.disconnect(); stream.getTracks().forEach(t => t.stop()); void context?.close(); };
  } catch (error) { stream.getTracks().forEach(t => t.stop()); void context?.close(); throw error; }
}
