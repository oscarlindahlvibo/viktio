import { useEffect, useRef, useState } from 'react';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { readVoiceSettings, speak, stopSpeaking } from '@/lib/voice';
import { finishReport, progressReport, reportStep } from './format';
import { nativeTracking, watchOutdoorLocation } from './location';
import { outdoorActivities, outdoorKcal, simplifyRoute, type OutdoorActivity } from './math';
import type { ReportInterval, ReportStat } from './preferences';
import { guidedCues, guidedRecord, type GuidedWorkout } from './guided';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import type { OutdoorSession } from './sessions';
import { breakTrack, newTrack, recordFix } from './tracker';

type Phase = 'ready' | 'running' | 'paused' | 'finished';
type LocationIssue = 'denied' | 'unavailable' | null;
const FIRST_FIX_WAIT = 25_000;

export function useOutdoorRecorder(activity: OutdoorActivity, autoPause: boolean, keepAwake: boolean, reports: ReportInterval, stats?: ReportStat[], guide?: GuidedWorkout | null) {
  const phaseRef = useRef<Phase>('ready');
  const [phase, setPhase] = useState<Phase>('ready');
  const [track, setTrack] = useState(newTrack);
  const current = useRef(track);
  const [issue, setIssue] = useState<LocationIssue>(null);
  const [wakeError, setWakeError] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [wakeQueue] = useState(() => ({ pending: Promise.resolve() }));
  const startTime = useRef(0);
  const cutoff = useRef(0);
  const reportIndex = useRef(0);
  // Guidance counts time while the pass runs, not while it is paused by hand.
  const pausedAt = useRef(0);
  const pausedTotal = useRef(0);
  const guidedAt = useRef(0);
  const activeSeconds = (at: number) => startTime.current
    ? Math.max(0, (at - startTime.current - pausedTotal.current - (pausedAt.current ? at - pausedAt.current : 0)) / 1000) : 0;
  const [attempt, setAttempt] = useState(0);

  function announce(message: string) {
    if (reports !== 'off' && readVoiceSettings().enabled) void speak(message, { interrupt: true });
  }

  function publish(next: typeof track) {
    current.current = next;
    setTrack(next);
  }

  function transition(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function start() {
    if (phaseRef.current !== 'ready') return;
    startTime.current = cutoff.current = Date.now();
    setNow(startTime.current);
    transition('running');
    announce(`${outdoorActivities[activity]}. Passet har startat.`);
  }

  function pause() {
    if (phaseRef.current !== 'running') return;
    transition('paused');
    pausedAt.current = Date.now();
    publish(breakTrack(current.current));
    announce('Passet är pausat.');
  }

  function resume() {
    if (phaseRef.current !== 'paused') return;
    cutoff.current = Date.now();
    pausedTotal.current += cutoff.current - pausedAt.current;
    pausedAt.current = 0;
    setIssue(null);
    transition('running');
    announce('Passet fortsätter.');
  }

  function retryLocation() {
    cutoff.current = Date.now();
    publish(breakTrack(current.current));
    setIssue(null);
    setAttempt((value) => value + 1);
  }

  function finish(weightKg: number): OutdoorSession {
    const ended = Date.now();
    const recorded = current.current;
    transition('finished');
    const moving = Math.round(recorded.seconds);
    const guidedSeconds = activeSeconds(ended);
    announce(finishReport(activity, recorded.meters, moving));
    return {
      id: crypto.randomUUID(),
      activity_type: activity,
      started_at: new Date(startTime.current).toISOString(),
      finished_at: new Date(ended).toISOString(),
      moving_seconds: moving,
      distance_m: Math.round(recorded.meters),
      elevation_gain_m: recorded.elevation === null ? null : Math.round(recorded.elevation),
      estimated_kcal: outdoorKcal(activity, recorded.meters, recorded.seconds, weightKg),
      splits: recorded.splits,
      route: simplifyRoute(recorded.route),
      guided: guide ? guidedRecord(guide, guidedSeconds) : null,
    };
  }

  useEffect(() => {
    if (phase !== 'running' && phase !== 'paused') return;
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [phase]);

  useEffect(() => () => { if (phaseRef.current !== 'ready') void stopSpeaking(); }, []);

  // Guided cues run on their own clock so they keep time when GPS is weak.
  useEffect(() => {
    if (!guide || phase !== 'running') return;
    const check = () => {
      const at = activeSeconds(Date.now());
      const before = guidedAt.current;
      const cues = guidedCues(guide, before, at);
      guidedAt.current = at;
      if (!cues.length) return;
      void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => navigator.vibrate?.(300));
      if (readVoiceSettings().enabled) cues.forEach((cue, i) => void speak(cue, { interrupt: i === 0 && before > 5 }));
    };
    check();
    const tick = window.setInterval(check, 500);
    return () => window.clearInterval(tick);
  }, [guide, phase]);

  useEffect(() => {
    if (phase !== 'running') return;
    let active = true;
    let disconnect: (() => void | Promise<void>) | undefined;
    const waiting = window.setTimeout(() => {
      if ((current.current.position?.time ?? 0) < cutoff.current) setIssue((previous) => previous ?? 'unavailable');
    }, FIRST_FIX_WAIT);
    const visibility = () => {
      cutoff.current = Date.now();
      publish(breakTrack(current.current));
      setNow(cutoff.current);
    };
    if (!nativeTracking) document.addEventListener('visibilitychange', visibility);
    void watchOutdoorLocation((fix) => {
      if (!active || phaseRef.current !== 'running' || fix.time < cutoff.current ||
          (!nativeTracking && document.hidden)) return;
      const previous = current.current;
      const next = recordFix(previous, fix, activity, autoPause);
      if (next === previous) return;
      publish(next);
      setIssue(null);
      if (reports === 'off' || !readVoiceSettings().enabled) return;
      if (!previous.autoPaused && next.autoPaused) void speak('Passet är automatiskt pausat.');
      if (previous.autoPaused && next.speed.length) void speak('Passet fortsätter automatiskt.');
      const step = reportStep(reports, next.meters, next.seconds);
      if (step > reportIndex.current) {
        reportIndex.current = step;
        void speak(progressReport(reports, step, activity, next.meters, next.seconds, stats, next.splits));
      }
    }, (denied) => {
      if (active) setIssue(denied ? 'denied' : 'unavailable');
    }).then(async (stop) => {
      if (active) disconnect = stop;
      else await stop();
    }).catch(() => {
      if (active) setIssue('unavailable');
    });
    return () => {
      active = false;
      window.clearTimeout(waiting);
      document.removeEventListener('visibilitychange', visibility);
      if (disconnect) void Promise.resolve().then(disconnect).catch(() => undefined);
    };
  }, [activity, attempt, autoPause, phase, reports]);

  const activeSession = phase === 'running' || phase === 'paused';
  useEffect(() => {
    if (!keepAwake || !activeSession) return;
    let active = true;
    wakeQueue.pending = wakeQueue.pending.then(async () => {
      if (active) await KeepAwake.keepAwake();
    }).catch(() => {
      if (active) setWakeError(true);
    });
    return () => {
      active = false;
      wakeQueue.pending = wakeQueue.pending.then(() => KeepAwake.allowSleep()).catch(() => undefined);
    };
  }, [keepAwake, activeSession, wakeQueue]);

  return { phase, track, issue, wakeError, now, elapsed: startTime.current ? (now - startTime.current) / 1000 : 0, activeElapsed: activeSeconds(now),
    start, pause, resume, finish, retryLocation };
}
