import { useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/components/providers/auth-provider';
import { supabase } from '@/lib/supabase/client';
import { toLocalDate } from '@/lib/dates';
import { coachPause, coachRoutinePreferences, loadCoachSignals, reserveCoachMessage } from '@/lib/coach/data';
import { decide, PRIVATE_SUPPORT_ID, type SupportChoice } from '@/lib/coach/decide';
import type { RoutinePreferences } from '@/lib/routines';
import type { CoachMessage } from '@/lib/coach/texts';
import { CoachMessageContent } from './coach-card';

const CHOICES: { value: SupportChoice; label: string }[] = [
  { value: 'urge', label: 'Sug eller småätande' },
  { value: 'stress', label: 'Stress' },
  { value: 'boredom', label: 'Tristess' },
  { value: 'hard_day', label: 'Efter en svår dag' },
  { value: 'movement', label: 'Svårt att komma igång med rörelse' },
  { value: 'write', label: 'Jag vill bara skriva av mig' },
  { value: 'hungry', label: 'Jag är hungrig' },
  { value: 'unsure', label: 'Jag är osäker på om jag är hungrig' },
];

const ANSWERS = [{ value: 'ja', label: 'Ja' }, { value: 'lite', label: 'Lite' }, { value: 'nej', label: 'Nej' }] as const;
type Answer = (typeof ANSWERS)[number]['value'];

export function Support({ userId }: { userId: string }) {
  const { profile } = useAuth();
  const [choice, setChoice] = useState<SupportChoice>();
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<CoachMessage | null>();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [answer, setAnswer] = useState<Answer>();
  const [saving, setSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState(false);
  const request = useRef(0);
  const feedbackWrite = useRef(false);
  const feedbackId = useRef<string>();

  async function ask(value: SupportChoice) {
    const id = ++request.current;
    feedbackId.current = undefined;
    setChoice(value);
    setMessage(undefined);
    setAnswer(undefined);
    setFailed(false);
    setFeedbackError(false);
    const now = new Date();
    const viewedDay = toLocalDate(now);
    const event = { kind: 'help', choice: value } as const;
    const ownProfile = profile?.id === userId ? profile : null;
    const context = { ...coachPause(ownProfile, now), now, viewedDay, event };

    if (value === 'eating_concern') {
      setLoading(false);
      setMessage(decide({ ...context, history: [] }));
      return;
    }
    setLoading(true);
    try {
      const signals = value === 'movement' && ownProfile
        ? await loadCoachSignals(userId, viewedDay, coachRoutinePreferences(ownProfile as typeof ownProfile & Partial<RoutinePreferences>), event)
          .catch(() => undefined)
        : undefined;
      if (request.current !== id) return;
      const result = await reserveCoachMessage(userId, { ...context, ...signals });
      if (request.current === id) setMessage(result);
    } catch {
      if (request.current === id) setFailed(true);
    } finally {
      if (request.current === id) setLoading(false);
    }
  }

  async function saveFeedback(value: Answer) {
    if (!message || message.id === PRIVATE_SUPPORT_ID || feedbackWrite.current || answer) return;
    const id = request.current;
    feedbackWrite.current = true;
    setSaving(true);
    setFeedbackError(false);
    try {
      feedbackId.current ??= crypto.randomUUID();
      const { error } = await supabase.from('coach_feedback').upsert({
        id: feedbackId.current, user_id: userId, message_id: message.id, helped: value,
      }, { onConflict: 'id' });
      if (error) throw error;
      if (request.current === id) setAnswer(value);
    } catch {
      if (request.current === id) setFeedbackError(true);
    } finally {
      feedbackWrite.current = false;
      setSaving(false);
    }
  }

  return (
    <Card className="space-y-4 rounded-3xl border-0 p-6 shadow-card">
      <fieldset className="min-w-0">
        <legend className="mb-4 text-lg font-semibold tracking-tight">Vad skulle hjälpa just nu?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {CHOICES.map(({ label, value }) => (
            <Button className="h-auto min-h-11 justify-between gap-2 whitespace-normal bg-muted px-4 py-2 text-left font-normal text-foreground aria-pressed:bg-brand-soft aria-pressed:font-semibold" key={value} type="button"
              disabled={loading || saving} variant="ghost"
              aria-pressed={choice === value} onClick={() => void ask(value)}>
              {label}
              {choice === value && <Check className="size-4 shrink-0 text-brand" aria-hidden />}
            </Button>
          ))}
        </div>
      </fieldset>
      <button type="button" className="min-h-11 text-left text-sm font-medium text-foreground underline underline-offset-4"
        aria-pressed={choice === 'eating_concern'} onClick={() => void ask('eating_concern')}>
        Jag är orolig för mitt ätande
      </button>
      {loading && <p role="status" className="text-sm text-muted-foreground">Hämtar stöd</p>}
      {failed && <p role="alert" className="text-sm text-destructive">Stödet kunde inte hämtas. Försök igen.</p>}
      {message === null && <p role="status" className="text-sm text-muted-foreground">Inget nytt förslag för det valet just nu.</p>}
      {choice === 'write' && (
        <label className="block space-y-1 text-sm">
          <span>Skriv för dig själv</span>
          <Textarea placeholder="Vad vill du få ur dig?" maxLength={2000} autoComplete="off"
            value={note} onChange={(event) => setNote(event.target.value)} />
          <span className="block text-muted-foreground">Texten försvinner när du lämnar sidan.</span>
        </label>
      )}
      {message && (
        <div className="space-y-4 rounded-[20px] bg-surface p-4 text-foreground">
          <CoachMessageContent message={message} />
          {message.id !== PRIVATE_SUPPORT_ID && (answer ? (
            <p className="text-sm text-muted-foreground" role="status">Ditt svar har sparats.</p>
          ) : (
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Hjälpte det?</legend>
              <div className="flex flex-wrap gap-2">
                {ANSWERS.map(({ label, value }) => (
                  <Button key={value} type="button" variant="outline" className="min-h-11" disabled={saving}
                    onClick={() => void saveFeedback(value)}>{label}</Button>
                ))}
              </div>
              {feedbackError && <p role="alert" className="text-sm text-destructive">Svaret kunde inte sparas. Försök igen.</p>}
            </fieldset>
          ))}
        </div>
      )}
    </Card>
  );
}
