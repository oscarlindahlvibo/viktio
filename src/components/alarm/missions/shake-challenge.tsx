import styles from './missions.module.css';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { useEffect, useRef, useState } from 'react';
import { makeShakeDetector } from '@/lib/alarm/missions/shake';
import { MissionArt } from './art';
import { MissionButton } from './controls';

type MotionPermission = typeof DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

export function ShakeChallenge({ target, onComplete, onBlocked }: {
  target: number;
  onComplete: () => void;
  onBlocked: () => void;
}) {
  const [enabled, setEnabled] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const total = useRef(0);

  async function start() {
    setRequesting(true);
    setError('');
    try {
      if (typeof DeviceMotionEvent === 'undefined') throw new Error('Motion unavailable');
      const permission = (DeviceMotionEvent as MotionPermission).requestPermission?.();
      if (permission && await permission !== 'granted') throw new Error('Motion permission denied');
      setEnabled(true);
    } catch {
      setError('Rörelsemätningen är inte tillgänglig.');
      onBlocked();
    } finally {
      setRequesting(false);
    }
  }

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let native: PluginListenerHandle | undefined;
    const detect = makeShakeDetector();
    const noMotion = window.setTimeout(() => {
      setError('Telefonen skickar inga rörelsedata.');
      onBlocked();
    }, 6_000);

    const handle: (event: Pick<DeviceMotionEvent, 'acceleration' | 'accelerationIncludingGravity'>) => void = (event) => {
      if (!active || total.current >= target) return;
      const { acceleration, accelerationIncludingGravity } = event;
      if ([acceleration, accelerationIncludingGravity].some((value) =>
        value && Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.z))) {
        window.clearTimeout(noMotion);
        setError('');
      }
      if (!detect(performance.now(), acceleration, accelerationIncludingGravity)) return;
      total.current++;
      setCount(total.current);
      if (total.current === target) onComplete();
    };

    if (Capacitor.isNativePlatform()) {
      void import('@capacitor/motion').then(({ Motion }) => Motion.addListener('accel', handle)).then((listener) => {
        if (active) native = listener;
        else void listener.remove();
      }).catch(() => { if (active) window.addEventListener('devicemotion', handle); });
    } else {
      window.addEventListener('devicemotion', handle);
    }

    return () => {
      active = false;
      window.clearTimeout(noMotion);
      window.removeEventListener('devicemotion', handle);
      void native?.remove();
    };
  }, [enabled, onBlocked, onComplete, target]);

  return <div className={styles.spacedGroup}>
    <div className={styles.shakePanel}>
      <div className={styles.shakeArt}><MissionArt kind="shake" /></div>
      <p className={styles.lightText}>Håll i telefonen och skaka den med korta pauser.</p>
      <p className={styles.shakeCount}>{count} <span className={styles.shakeTarget}>/ {target}</span></p>
      <div role="progressbar" aria-label="Avklarade skakningar" aria-valuenow={count} aria-valuemax={target} aria-valuemin={0}
        className={styles.meter}>
        <div className={styles.meterFill} style={{ width: `${100 * count / target}%` }} />
      </div>
    </div>
    {!enabled && <MissionButton disabled={requesting} onClick={() => void start()}>Aktivera rörelsemätning</MissionButton>}
    {error && <p role="status" className={styles.feedback}>{error}</p>}
  </div>;
}
