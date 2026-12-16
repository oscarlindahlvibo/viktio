import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/lib/supabase/client';
import { loadReflectionData } from '@/lib/coach/data';
import { NEXT_TRY_SUGGESTIONS, summarizeReflection, type ReflectionData } from '@/lib/coach/week';
import type { RoutinePreferences } from '@/lib/routines';
import { GLASS_ML } from '@/lib/lifestyle';

const QUESTIONS = [
  { key: 'went_well', label: 'Vad gick bra?' },
  { key: 'hard', label: 'Vad var svårt?' },
  { key: 'next_try', label: 'En sak jag vill prova nästa vecka' },
] as const;
const EMPTY = { went_well: '', hard: '', next_try: '' };
type Reflection = typeof EMPTY;

export function WeeklyReflection({ userId, start, end, preferences }: {
  userId: string; start: string; end: string; preferences: RoutinePreferences;
}) {
  const [values, setValues] = useState<Reflection>();
  const [summary, setSummary] = useState<ReflectionData>();
  const [summaryFailed, setSummaryFailed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [reflectionRetry, setReflectionRetry] = useState(0);
  const [summaryRetry, setSummaryRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const write = useRef(false);

  useEffect(() => {
    let active = true;
    supabase.from('coach_reflections').select('went_well,hard,next_try')
      .eq('user_id', userId).eq('week_start', start).maybeSingle().then(({ data, error }) => {
        if (!active) return;
        if (error) setLoadFailed(true);
        else setValues(data ?? EMPTY);
      });
    return () => { active = false; };
  }, [userId, start, reflectionRetry]);

  useEffect(() => {
    let active = true;
    void loadReflectionData(userId, start, end).then((data) => {
      if (active) setSummary(data);
    }).catch(() => { if (active) setSummaryFailed(true); });
    return () => { active = false; };
  }, [userId, start, end, summaryRetry]);

  const stats = summary && summarizeReflection(summary, preferences, start, end);
  const valid = !!values && QUESTIONS.every(({ key }) => values[key].trim());
  const formatDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' });

  function change(key: keyof Reflection, value: string) {
    setValues((current) => ({ ...(current ?? EMPTY), [key]: value }));
    setSaved(false);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!values || !valid || write.current) return;
    write.current = true;
    setSaving(true);
    setSaveFailed(false);
    try {
      const row = { went_well: values.went_well.trim(), hard: values.hard.trim(), next_try: values.next_try.trim() };
      const { error } = await supabase.from('coach_reflections').upsert({ user_id: userId, week_start: start, ...row },
        { onConflict: 'user_id,week_start' });
      if (error) throw error;
      setValues(row);
      setSaved(true);
    } catch {
      setSaveFailed(true);
    } finally {
      write.current = false;
      setSaving(false);
    }
  }

  return (
    <Card className="space-y-4 rounded-3xl border-0 p-6 shadow-card">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold tracking-tight">Veckoreflektion</h2>
        <p className="text-sm text-muted-foreground">{formatDay(start)}–{formatDay(end)}</p>
      </div>
      {stats ? (
        <dl aria-label="Veckans registreringar" className="grid grid-cols-2 gap-2 text-sm">
          {[
            { label: 'Dagar med matlogg', value: stats.loggedDays },
            { label: 'Registrerade glas vatten', value: (stats.waterMl / GLASS_ML).toLocaleString('sv-SE', { maximumFractionDigits: 1 }) },
            { label: 'Registrerade rörelseminuter', value: stats.movementMinutes },
            { label: 'Avklarade tillfällen för dina valda rutiner', value: stats.routinesDone },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-[20px] bg-surface p-4 text-foreground">
              <dt>{label}</dt>
              <dd className="mt-1 text-2xl font-light tabular-nums tracking-tight">{value}</dd>
            </div>
          ))}
        </dl>
      ) : <p role="status" className="text-sm text-muted-foreground">
        {summaryFailed ? 'Veckans registreringar kunde inte hämtas.' : 'Hämtar veckans registreringar'}
      </p>}
      {(loadFailed || summaryFailed) && <Button variant="outline" type="button" disabled={saving} onClick={() => {
        if (loadFailed) {
          setLoadFailed(false);
          setReflectionRetry((value) => value + 1);
        }
        if (summaryFailed) {
          setSummaryFailed(false);
          setSummaryRetry((value) => value + 1);
        }
      }}>Hämta igen</Button>}
      {loadFailed && <p role="alert" className="text-sm text-destructive">Reflektionen kunde inte hämtas.</p>}
      {!values && !loadFailed && <p role="status" className="text-sm text-muted-foreground">Hämtar reflektion</p>}
      {values && (
        <form className="space-y-4" onSubmit={(event) => void save(event)}>
          {QUESTIONS.map(({ key, label }) => (
            <div key={key} className="space-y-2">
              {key === 'next_try' && <label className="block text-sm">Förslag för nästa vecka
                <select className="mt-2 block min-h-11 w-full rounded-xl border border-current bg-background px-3 text-muted-foreground"
                  value="" disabled={saving} onChange={(event) => { if (event.target.value) change(key, event.target.value); }}>
                  <option value="">Välj ett förslag</option>
                  {NEXT_TRY_SUGGESTIONS.map((suggestion) => <option key={suggestion}>{suggestion}</option>)}
                </select>
              </label>}
              <label className="block text-sm">{label}
                <Textarea required maxLength={500} value={values[key]} disabled={saving}
                  onChange={(event) => change(key, event.target.value)} />
              </label>
            </div>
          ))}
          <Button type="submit" className="min-h-11" disabled={!valid || saving}>Spara reflektion</Button>
          {saved && <p role="status" className="text-sm text-muted-foreground">Reflektionen har sparats.</p>}
          {saveFailed && <p role="alert" className="text-sm text-destructive">Reflektionen kunde inte sparas. Försök igen.</p>}
        </form>
      )}
    </Card>
  );
}
