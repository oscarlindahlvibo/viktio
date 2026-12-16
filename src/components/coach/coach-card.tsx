import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/components/providers/auth-provider';
import { toLocalDate } from '@/lib/dates';
import { coachPause, coachRoutinePreferences, loadCoachSignals, reserveCoachMessage } from '@/lib/coach/data';
import { PRIVATE_SUPPORT_ID, type CoachEvent } from '@/lib/coach/decide';
import type { RoutinePreferences } from '@/lib/routines';
import type { CoachMessage } from '@/lib/coach/texts';

const CARE_URL = 'https://www.1177.se/sjukdomar--besvar/psykiska-sjukdomar-och-besvar/atstorningar/atstorningar/';

export function CoachMessageContent({ message }: { message: CoachMessage }) {
  return (
    <div className="space-y-4 leading-relaxed" aria-live="polite">
      <div className="flex items-start gap-3">
        <MessageCircle className="mt-1 size-4 shrink-0 text-highlight" aria-hidden />
        <p>{message.text}</p>
      </div>
      {message.suggestion && <p className="text-sm text-muted-foreground">{message.suggestion}</p>}
      {message.id === PRIVATE_SUPPORT_ID && (
        <a className="inline-flex min-h-11 items-center font-medium text-muted-foreground underline" href={CARE_URL} target="_blank" rel="noreferrer">
          Läs om stöd och vård på 1177
        </a>
      )}
    </div>
  );
}

export function useCoachClock(onForeground?: () => void) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => { if (!document.hidden) setNow(new Date()); };
    const timer = window.setInterval(update, 30_000);
    const foreground = () => {
      if (document.hidden) return;
      update();
      onForeground?.();
    };
    document.addEventListener('visibilitychange', foreground);
    window.addEventListener('focus', foreground);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', foreground);
      window.removeEventListener('focus', foreground);
    };
  }, [onForeground]);
  return now;
}

const START = { kind: 'start' } as const;
const RETURN = { kind: 'return' } as const;

export function ProactiveCoach({ date, event, occurrence, food }: {
  date?: string;
  event?: Exclude<CoachEvent, { kind: 'help' }>;
  occurrence?: string | number;
  food?: { entries: number; baseBalance?: number | null; coachingEnabled?: boolean };
}) {
  const [foreground, setForeground] = useState(0);
  const onForeground = useCallback(() => setForeground((value) => value + 1), []);
  const now = useCoachClock(onForeground);
  const day = toLocalDate(now);
  const viewedDay = date ?? day;
  const { user, profile } = useAuth();
  const userId = user?.id;
  const ownProfile = profile?.id === userId ? profile : null;
  const scope = `${userId}:${day}:${occurrence ?? ''}`;
  const [card, setCard] = useState<{ scope: string; message: CoachMessage }>();
  const pause = coachPause(ownProfile, now);
  const visible = card?.scope === scope && viewedDay === day &&
    (card.message.pausedAllowed || (!pause.pointsPaused && pause.pauseReason !== 'age'));

  const preferences = ownProfile && coachRoutinePreferences(ownProfile as typeof ownProfile & Partial<RoutinePreferences>);
  const timeBucket = Math.floor((now.getHours() * 60 + now.getMinutes()) / 30);
  const localTime = now.toTimeString().slice(0, 5);
  const sleepStarted = preferences && localTime >= preferences.routine_sleep_start.slice(0, 5);
  const sleepEnded = preferences && localTime >= preferences.routine_sleep_end.slice(0, 5);
  const latest = useRef({ now, ownProfile, event, food });
  latest.current = { now, ownProfile, event, food };
  useEffect(() => {
    if (!userId || !ownProfile || visible || viewedDay !== day || document.hidden) return;
    let active = true;
    const run = async () => {
      const current = latest.current;
      if (!current.ownProfile) return;
      const preferences = coachRoutinePreferences(current.ownProfile as typeof current.ownProfile & Partial<RoutinePreferences>);
      // A receipt carries the confirmed operation. Other cards need current observations.
      const trigger = current.event ?? RETURN;
      const signals = trigger.kind === 'training' ? {} : await loadCoachSignals(userId, day, preferences, trigger);
      if (!active) return;

      const context = { ...signals, ...coachPause(current.ownProfile, current.now), now: current.now, viewedDay, food: current.food };
      const first = await reserveCoachMessage(userId, { ...context, event: trigger });
      const message = first ?? (!current.event && active
        ? await reserveCoachMessage(userId, { ...context, event: START }) : null);
      if (message && active) setCard({ scope, message });
    };
    void run().catch(() => undefined);
    return () => { active = false; };
  }, [day, viewedDay, userId, ownProfile, visible, scope, foreground, timeBucket, sleepStarted, sleepEnded]);

  return visible ? (
    <Card className="mb-6 space-y-2 rounded-3xl border-0 p-6 text-left shadow-card">
      <CoachMessageContent message={card.message} />
      <Link to="/app/coach" className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline">Stöd just nu</Link>
    </Card>
  ) : null;
}
