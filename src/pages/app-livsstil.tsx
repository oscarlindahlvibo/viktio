import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, Droplets, Footprints, Minus, Moon, Plus, Ruler, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRouter, useSearchParams } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { useLifestyle } from '@/hooks/use-lifestyle';
import { useDailyData } from '@/hooks/use-daily-data';
import { GLASS_ML, HABIT_SUGGESTIONS, MOOD_EMOJI, STRESS_LABELS } from '@/lib/lifestyle';
import { RoutineList } from '@/components/routines/routine-list';
import { RoutineSettings } from '@/components/routines/routine-settings';
import { MovementWeekCard } from '@/components/training/movement-week-card';
import { ProactiveCoach, useCoachClock } from '@/components/coach/coach-card';
import { toLocalDate } from '@/lib/dates';

const today = () => toLocalDate();

export default function LifestylePage() {
  const router = useRouter();
  const params = useSearchParams();
  const clock = useCoachClock();
  const date = params.get('date') || toLocalDate(clock);
  const [completedWalk, setCompletedWalk] = useState<{ date: string; occurrence: number }>();
  const life = useLifestyle(date);
  const daily = useDailyData(date);
  const [newHabit, setNewHabit] = useState('');
  const [editing, setEditing] = useState(false);
  const [stepsInput, setStepsInput] = useState('');
  const [sleepInput, setSleepInput] = useState('');

  const { checkin } = life;
  const water = checkin.water_ml ?? 0;
  const hasWaterRoutine = life.preferences.routine_keys.includes('water');

  useEffect(() => {
    setStepsInput(checkin.steps != null ? String(checkin.steps) : '');
  }, [checkin.steps]);

  const unusedSuggestions = HABIT_SUGGESTIONS.filter((s) => !life.habits.some((h) => h.name === s.name));

  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-8">
      <div className="mb-6 flex items-center gap-2">
        <button onClick={() => router.back()} aria-label="Tillbaka" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-muted">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-[2rem] font-semibold leading-tight tracking-tight">Livsstil</h1>
          <p className="text-xs text-muted-foreground">
            {date === today() ? 'Idag' : new Date(`${date}T12:00:00`).toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
      </div>

      <ProactiveCoach date={date} occurrence={completedWalk?.date === date ? completedWalk.occurrence : undefined}
        event={completedWalk?.date === date ? { kind: 'logged', domain: 'routine', routineKey: 'walk' } : undefined} />

      <Card className="rounded-3xl border-0 shadow-card p-4 sm:p-6 mb-6 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Mina rutiner</h2>
          {!editing && <Button variant="outline" className="min-h-11" disabled={life.loading} onClick={() => setEditing(true)}>Välj rutiner</Button>}
        </div>
        {editing && !life.loading ? <RoutineSettings life={life} onClose={() => setEditing(false)} /> :
          <RoutineList life={life} foodLogged={daily.logEntries.length > 0} editable onCompleted={(key) => {
            if (key === 'walk') setCompletedWalk({ date, occurrence: Date.now() });
          }} />}
      </Card>

      <MovementWeekCard date={date} />

      {/* Water */}
      <Card className="mb-6 flex flex-wrap items-center gap-2 rounded-3xl border-0 p-4 shadow-card sm:p-6">
        <Droplets className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-24 flex-1">
          <h2 className="font-semibold">Vatten</h2>
          <p className="text-sm tabular-nums text-muted-foreground">{water / GLASS_ML} glas à 2,5 dl</p>
          {hasWaterRoutine && (
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              {water >= life.preferences.routine_water_glasses * GLASS_ML && (
                <><Check className="size-4 text-brand" aria-hidden /><span className="sr-only">Uppnått.</span></>
              )}
              Mål {life.preferences.routine_water_glasses} glas
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="icon" aria-label="Ta bort ett glas vatten" disabled={life.loading || life.saving || water === 0} className="size-11 rounded-xl" onClick={() => life.updateCheckin({ water_ml: Math.max(water - GLASS_ML, 0) })}>
            <Minus className="size-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Lägg till ett glas vatten" disabled={life.loading || life.saving} className="size-11 rounded-xl" onClick={() => life.updateCheckin({ water_ml: water + GLASS_ML })}>
            <Plus className="size-4" />
          </Button>
        </div>
      </Card>

      {/* Sleep */}
      <Button variant="outline" className="mb-3 min-h-11 w-full rounded-2xl" onClick={() => router.push('/app/somn')}><Moon className="mr-2 size-4" />Nattläge och sömnhistorik</Button>
      <Card className="rounded-3xl border-0 shadow-card p-4 sm:p-6 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Moon className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold flex-1">Sömn i natt</h2>
          <span className="text-lg font-bold">{checkin.sleep_hours != null ? `${String(checkin.sleep_hours).replace('.', ',')} h` : '–'}</span>
        </div>
        <form className="flex items-end gap-2" onSubmit={async (event) => {
          event.preventDefault();
          if (sleepInput && await life.updateCheckin({ sleep_hours: Number(sleepInput) })) setSleepInput('');
        }}>
          <label className="flex-1 text-sm">Sömntid i timmar
            <Input required type="number" inputMode="decimal" min={0} max={24} step={0.5}
              value={sleepInput} placeholder={checkin.sleep_hours?.toString()} onChange={(event) => setSleepInput(event.target.value)} />
          </label>
          <Button className="min-h-11" variant="outline" disabled={life.loading || life.saving || !sleepInput}>Spara</Button>
        </form>
        <p className="text-xs text-muted-foreground mt-3 mb-2">Hur sov du?</p>
        <ScaleButtons value={checkin.sleep_quality ?? null} labels={['Dåligt', '', 'Okej', '', 'Mycket bra']} onChange={(v) => life.updateCheckin({ sleep_quality: v })} />
      </Card>

      {/* Mood & stress */}
      <Card className="rounded-3xl border-0 shadow-card p-4 sm:p-6 mb-6">
        <h2 className="font-semibold mb-3">Humör</h2>
        <div className="grid grid-cols-5 gap-2 mb-4">
          {MOOD_EMOJI.map((emoji, i) => (
            <button
              key={i}
              onClick={() => life.updateCheckin({ mood: i + 1 })}
              aria-pressed={checkin.mood === i + 1}
              className={cn('h-12 rounded-xl border text-2xl', checkin.mood === i + 1 ? 'border-current bg-brand-soft text-foreground' : 'border-border')}
            >
              {emoji}
            </button>
          ))}
        </div>
        <h2 className="font-semibold mb-2">Stress</h2>
        <ScaleButtons value={checkin.stress ?? null} labels={STRESS_LABELS} onChange={(v) => life.updateCheckin({ stress: v })} />
      </Card>

      {/* Steps */}
      <Card className="rounded-3xl border-0 shadow-card p-4 sm:p-6 mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Footprints className="size-4 text-muted-foreground" aria-hidden />
          <h2 className="font-semibold">Steg</h2>
        </div>
        <p className="text-xs text-muted-foreground mb-2">Hämtas automatiskt om du kopplat Apple Hälsa eller Health Connect under Profil.</p>
        <div className="flex gap-2">
          <Input inputMode="numeric" value={stepsInput} onChange={(e) => setStepsInput(e.target.value)} placeholder="Antal steg" className="h-11 rounded-xl" />
          <Button
            variant="outline"
            className="h-11 rounded-xl"
            onClick={() => {
              const n = parseInt(stepsInput.replace(/\s/g, ''));
              if (Number.isFinite(n) && n >= 0) life.updateCheckin({ steps: n }).then((saved) => { if (saved) toast.success('Steg sparade'); });
            }}
          >
            Spara
          </Button>
        </div>
      </Card>

      {/* Habits */}
      <Card className="rounded-3xl border-0 shadow-card p-4 sm:p-6 mb-6">
        <h2 className="font-semibold mb-3">Egna vanor</h2>
        {life.habits.length === 0 && <p className="text-sm text-muted-foreground mb-3">Lägg till en egen vana för att kunna välja den som rutin.</p>}
        <div className="space-y-2 mb-3">
          {life.habits.map((habit) => (
            <div key={habit.id} className="flex min-h-11 items-center gap-3 text-sm">
              <span aria-hidden>{habit.icon ?? '✅'}</span>
              <span className="flex-1">{habit.name}</span>
              <button onClick={() => life.removeHabit(habit.id)} disabled={life.saving}
                className="grid size-11 place-items-center text-muted-foreground" aria-label={`Ta bort vanan ${habit.name}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        {unusedSuggestions.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {unusedSuggestions.slice(0, 6).map((s) => (
              <button key={s.name} onClick={() => life.addHabit(s.name, s.icon)} className="px-3 py-1.5 rounded-full border border-border text-xs">
                {s.icon} {s.name}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <Input value={newHabit} onChange={(e) => setNewHabit(e.target.value)} placeholder="Egen vana" className="h-11 rounded-xl" />
          <Button
            variant="outline"
            className="h-11 rounded-xl"
            disabled={life.loading || life.saving || !newHabit.trim()}
            onClick={async () => {
              if (await life.addHabit(newHabit)) setNewHabit('');
            }}
          >
            Lägg till
          </Button>
        </div>
      </Card>

      <Measurements />
    </div>
  );
}

function ScaleButtons({ value, labels, onChange }: { value: number | null; labels: string[]; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((v) => (
          <button key={v} onClick={() => onChange(v)} aria-pressed={value === v} className={cn('min-h-11 rounded-xl border text-sm font-medium', value === v ? 'border-current bg-brand-soft text-foreground' : 'border-border')}>
            {v}
          </button>
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-muted-foreground mt-1">
        <span>{labels[0]}</span>
        <span>{labels[labels.length - 1]}</span>
      </div>
    </div>
  );
}

const MEASURES = [
  { key: 'waist_cm', label: 'Midja', unit: 'cm' },
  { key: 'hip_cm', label: 'Höft', unit: 'cm' },
  { key: 'chest_cm', label: 'Bröst', unit: 'cm' },
  { key: 'arm_cm', label: 'Överarm', unit: 'cm' },
  { key: 'thigh_cm', label: 'Lår', unit: 'cm' },
  { key: 'body_fat_pct', label: 'Fettprocent', unit: '%' },
] as const;

type MeasureKey = (typeof MEASURES)[number]['key'];
type Measurement = { id: string; logged_at: string } & Partial<Record<MeasureKey, number | null>>;

function Measurements() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Measurement[]>([]);
  const [form, setForm] = useState<Partial<Record<MeasureKey, string>>>({});
  const [open, setOpen] = useState(false);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase.from('measurements').select('*').eq('user_id', user.id).order('logged_at', { ascending: true });
    setRows((data as Measurement[]) ?? []);
  };

  useEffect(() => {
    load();
  }, [user]);

  const save = async () => {
    if (!user) return;
    const values = Object.fromEntries(
      Object.entries(form)
        .map(([k, v]) => [k, parseFloat(String(v).replace(',', '.'))])
        .filter(([, v]) => Number.isFinite(v)),
    );
    if (Object.keys(values).length === 0) return;
    const { error } = await supabase.from('measurements').insert({ user_id: user.id, ...values });
    if (error) {
      toast.error('Kunde inte spara måtten');
      return;
    }
    toast.success('Mått sparade');
    setForm({});
    setOpen(false);
    load();
  };

  // Change since the first measurement, per measure.
  const changes = useMemo(
    () =>
      MEASURES.map((m) => {
        const values = rows.map((r) => r[m.key]).filter((v): v is number => v != null);
        if (values.length === 0) return null;
        return { ...m, latest: values[values.length - 1], change: values.length > 1 ? values[values.length - 1] - values[0] : null };
      }).filter(Boolean) as { key: string; label: string; unit: string; latest: number; change: number | null }[],
    [rows],
  );

  return (
    <Card className="rounded-3xl border-0 shadow-card p-4 sm:p-6 mb-6">
      <div className="flex items-center gap-2 mb-3">
        <Ruler className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-semibold flex-1">Kroppsmått</h2>
        <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setOpen(!open)}>
          {open ? 'Stäng' : 'Mät nu'}
        </Button>
      </div>
      {changes.length === 0 && !open && <p className="text-sm text-muted-foreground">Mått visar framsteg även när vågen står still. Mät en gång i månaden.</p>}
      {changes.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-3">
          {changes.map((c) => (
            <div key={c.key} className="rounded-xl bg-muted p-2 text-center">
              <p className="text-[11px] text-muted-foreground">{c.label}</p>
              <p className="font-bold text-sm">{String(c.latest).replace('.', ',')} {c.unit}</p>
              {c.change != null && c.change !== 0 && (
                <p className={cn('text-[11px] font-medium', c.change < 0 ? 'text-muted-foreground' : 'text-muted-foreground')}>
                  {c.change > 0 ? '+' : ''}{String(Math.round(c.change * 10) / 10).replace('.', ',')} {c.unit}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
      {open && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {MEASURES.map((m) => (
              <label key={m.key} className="text-xs text-muted-foreground">
                {m.label} ({m.unit})
                <Input inputMode="decimal" value={form[m.key] ?? ''} onChange={(e) => setForm((f) => ({ ...f, [m.key]: e.target.value }))} className="h-10 rounded-xl mt-1" />
              </label>
            ))}
          </div>
          <Button className="w-full h-11 rounded-xl" onClick={save}>Spara mått</Button>
        </div>
      )}
    </Card>
  );
}
