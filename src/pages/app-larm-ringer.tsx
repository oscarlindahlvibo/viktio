import { alarmOutput } from '@/lib/alarm/contract';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AlarmClock, ArrowRight, BellRing, MoonStar, Sunrise, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MissionRunner } from '@/components/alarm/mission-runner';
import type { Alarm } from '@/lib/alarm/contract';
import { keepAlarmScreenAwake, startAlarmSound, unlockAlarmAudio, vibrateAlarm } from '@/lib/alarm/playback';
import { alarmProblem, alarmSnapshot, finishAlarm, refreshAlarmNotifications, subscribeToAlarms } from '@/lib/alarm/ring';
import type { ActiveAlarm } from '@/lib/alarm/storage';

const clock = new Intl.DateTimeFormat('sv-SE', { hour: '2-digit', minute: '2-digit' });

export default function AlarmRingerPage() {
  const state = useSyncExternalStore(subscribeToAlarms, alarmSnapshot);
  const problem = useSyncExternalStore(subscribeToAlarms, alarmProblem);
  const [result, setResult] = useState<{ snooze: Date | null } | null>(null);

  return (
    <main className="flex min-h-[100dvh] flex-col bg-[#101b29] text-[#f6f7fa]">
      {state?.active ? (
        <Ringing key={`${state.active.id}:${state.active.startedAt}`} alarm={state.active.alarm} active={state.active} onStop={setResult} />
      ) : (
        <section className="m-auto w-full max-w-sm space-y-5 px-6 py-12 text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-white/10 text-[#f3ce9f]">
            {result?.snooze ? <MoonStar className="size-8" aria-hidden /> : result ? <Sunrise className="size-8" aria-hidden /> : <AlarmClock className="size-8" aria-hidden />}
          </div>
          <div className="space-y-2" role="status">
            <h1 className="text-4xl font-semibold tracking-tight">
              {result?.snooze ? 'Snooze' : result ? 'God morgon' : state ? 'Inget aktivt larm' : 'Läser larmen …'}
            </h1>
            {result && <p className="text-[#c0cddd]">{result.snooze ? `Larmet ringer igen ${clock.format(result.snooze)}.` : 'Larmet är avstängt.'}</p>}
          </div>
          {problem && (
            <div className="space-y-2 text-sm text-[#f3ce9f]" role="status">
              <p>{problem}</p>
              <Button variant="link" className="min-h-11 text-inherit" onClick={() => void refreshAlarmNotifications()}>Försök igen</Button>
            </div>
          )}
          {result && !result.snooze && (
            <Button asChild className="min-h-12 w-full rounded-xl bg-[#f3ce9f] text-[#182334] hover:bg-[#ffe0b9]">
              <Link to="/app/somn">Sömnsammanfattning <ArrowRight className="size-4" aria-hidden /></Link>
            </Button>
          )}
          {state && <Link to="/app/larm" className="inline-flex min-h-11 items-center text-sm font-medium text-[#c0cddd] underline underline-offset-4">Till mina larm</Link>}
        </section>
      )}
    </main>
  );
}

function Ringing({ alarm, active, onStop }: {
  alarm: Alarm; active: ActiveAlarm; onStop: (result: { snooze: Date | null }) => void;
}) {
  const [playing, setPlaying] = useState<boolean>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [missionDialog, setMissionDialog] = useState<Element | null>(null);
  const solved = useRef(false);
  const actionPending = useRef(false);

  const output = alarmOutput(alarm);
  // When the system alarm already rang before Viktio opened, its volume increase is done: continue at full volume.
  const alreadyRinging = Date.now() - active.at > 15_000;
  useEffect(() => {
    if (output === 'vibration') return;
    return startAlarmSound(alreadyRinging ? { ...alarm, rampSec: 0 } : alarm, true, setPlaying);
  }, [alarm, attempt, output]); // eslint-disable-line react-hooks/exhaustive-deps -- decided once per ring

  useEffect(() => {
    const stopVibration = output === 'sound' ? () => {} : vibrateAlarm();
    const allowSleep = keepAlarmScreenAwake();
    return () => {
      stopVibration();
      allowSleep();
    };
  }, [output]);

  useEffect(() => {
    if (alarm.mission.kind === 'none') return;
    // The full-screen mission uses a native modal dialog, which makes the outer screen inert.
    const findDialog = () => setMissionDialog(
      document.querySelector('dialog[aria-label="Väckningsuppdrag"]')?.firstElementChild ?? null,
    );
    findDialog();
    const observer = new MutationObserver(findDialog);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [alarm.mission.kind]);

  async function stop(action: 'complete' | 'snooze') {
    if (actionPending.current || (action === 'complete' && alarm.mission.kind !== 'none' && !solved.current)) return;
    actionPending.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await finishAlarm(active, action);
      if (result) onStop(result);
    } catch {
      setError('Ändringen kunde inte sparas. Försök igen.');
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  }

  const audioAction = playing === false && (
    <Button type="button" variant="ghost" className="min-h-11 text-[#f3ce9f] hover:bg-white/10 hover:text-[#f3ce9f]"
      onClick={() => { void unlockAlarmAudio().catch(() => undefined); setAttempt((value) => value + 1); }}>
      <Volume2 className="size-4" aria-hidden /> Aktivera larmljud
    </Button>
  );
  const snoozeAction = alarm.snoozeMin > 0 && (
    <Button variant="ghost" className="min-h-12 w-full rounded-2xl border border-white/25 text-[#f6f7fa] hover:bg-white/10 hover:text-white"
      disabled={busy} onClick={() => void stop('snooze')}>Snooze i {alarm.snoozeMin} minuter</Button>
  );
  const feedback = error && (
    <div className="space-y-2">
      <p className="text-sm" role="alert">{error}</p>
      {solved.current && <Button className="min-h-11 w-full" disabled={busy} onClick={() => void stop('complete')}>Försök stänga av igen</Button>}
    </div>
  );
  const time = clock.format(new Date(active.startedAt));
  const title = alarm.label || 'Väckarklocka';
  return (
    <section className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col justify-center gap-8 px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))] sm:px-8">
      <header className="space-y-3 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-white/10 text-[#f3ce9f]">
          <BellRing className="size-7" aria-hidden />
        </div>
        {active.reason === 'smart' && <p className="text-sm font-medium text-[#f3ce9f]">Smart väckning</p>}
        <time className="block text-7xl font-semibold leading-none tracking-tight tabular-nums" dateTime={new Date(active.startedAt).toISOString()}>
          {time}
        </time>
        <h1 className="break-words text-xl font-medium">{title}</h1>
        {!missionDialog && audioAction}
      </header>

      <div className="space-y-3 text-[#f6f7fa]">
        {alarm.mission.kind === 'none' ? (
          <Button className="min-h-14 w-full rounded-2xl bg-[#f3ce9f] text-[#182334] hover:bg-[#ffe0b9]" disabled={busy}
            onClick={() => void stop('complete')}>Stäng av larmet</Button>
        ) : (
          <div className="rounded-3xl bg-card p-4 text-card-foreground">
            <MissionRunner mission={alarm.mission} onComplete={() => { solved.current = true; void stop('complete'); }} />
          </div>
        )}
        {!missionDialog && feedback}
        {!missionDialog && snoozeAction}
      </div>
      {missionDialog && createPortal(
        <div className="space-y-2 text-center">
          <p className="break-words text-sm text-[#fff8e9]"><span className="tabular-nums">{time}</span> · {title}</p>
          {active.reason === 'smart' && <p className="text-sm text-[#f3ce9f]">Smart väckning</p>}
          {feedback}
          {audioAction}
          {snoozeAction}
        </div>, missionDialog,
      )}
    </section>
  );
}
