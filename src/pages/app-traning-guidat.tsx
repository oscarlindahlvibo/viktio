import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bike, ChevronDown, Footprints, Play, Plus, Timer, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { GuidedStepList, GuidedTimeline } from '@/components/training/outdoor/guided-timeline';
import {
  customWorkout, durationText, nextPlanSession, PLANS, readActivePlan, readCustomIntervals, saveActivePlan,
  saveCustomIntervals, totalSeconds, WORKOUTS, type CustomInterval, type GuidedPlan, type GuidedWorkout,
} from '@/lib/outdoor/guided';
import { outdoorActivities, type OutdoorActivity } from '@/lib/outdoor/math';
import { completedPlanSessions } from '@/lib/outdoor/sessions';
import { cn } from '@/lib/utils';

const icons = { walk: Footprints, run: Timer, bike: Bike };
const startUrl = (id: string) => `/app/traning/ute?guide=${encodeURIComponent(id)}`;
const minutes = (workout: Pick<GuidedWorkout, 'steps'>) => `${Math.round(totalSeconds(workout) / 60)} min`;

function WorkoutRow({ workout, onRemove }: { workout: GuidedWorkout; onRemove?: () => void }) {
  const [open, setOpen] = useState(false);
  const Icon = icons[workout.activity];
  return (
    <li className="rounded-3xl bg-card p-4 shadow-card">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon className="size-5" aria-hidden /></span>
        <button type="button" className="min-w-0 flex-1 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="flex items-center gap-1.5 font-semibold">{workout.title}<ChevronDown className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden /></span>
          <span className="block text-sm text-muted-foreground">{minutes(workout)} · {workout.summary}</span>
        </button>
        <Link to={startUrl(workout.id)} aria-label={`Starta ${workout.title}`} className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
          <Play className="size-4" aria-hidden />
        </Link>
      </div>
      <GuidedTimeline workout={workout} className="mt-3" />
      {open && (
        <div className="mt-3 space-y-3 border-t pt-3">
          <GuidedStepList workout={workout} />
          {onRemove && <Button variant="ghost" size="sm" className="text-destructive" onClick={onRemove}><Trash2 className="size-4" aria-hidden />Ta bort</Button>}
        </div>
      )}
    </li>
  );
}

function ActivePlan({ planId, since, onLeave }: { planId: string; since: string; onLeave: () => void }) {
  const { user } = useAuth();
  const [completed, setCompleted] = useState<Set<string>>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!user) return;
    void completedPlanSessions(user.id, planId, since).then(setCompleted).catch(() => setFailed(true));
  }, [user, planId, since]);
  const state = nextPlanSession(planId, completed ?? new Set());
  if (!state) return null;
  const { plan, next, done, total } = state;
  return (
    <section aria-label="Din plan" className="brand-hero relative isolate overflow-hidden rounded-[2rem] p-5 shadow-card">
      <div className="brand-orbit absolute -right-20 -top-20 -z-10 size-64" aria-hidden />
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-hero-accent">Din plan</p>
      <h2 className="mt-1 text-2xl font-semibold">{plan.title}</h2>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-hero-foreground/15" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Klara pass">
        <div className="h-full rounded-full bg-hero-accent" style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <p className="mt-1.5 text-sm text-hero-foreground/80">{completed ? `${done} av ${total} pass klara` : failed ? 'Kunde inte hämta dina pass' : 'Hämtar dina pass …'}</p>
      {next ? (
        <div className="mt-4 rounded-2xl bg-hero-foreground/10 p-4">
          <p className="text-xs text-hero-foreground/75">Nästa · vecka {next.week}, pass {next.session}</p>
          <p className="mt-0.5 font-semibold">{next.title} · {minutes(next)}</p>
          <p className="text-sm text-hero-foreground/80">{next.summary}</p>
          <Link to={startUrl(next.id)} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-hero-accent px-5 text-sm font-semibold text-[#172f28]">
            <Play className="size-4" aria-hidden />Starta passet
          </Link>
        </div>
      ) : <p className="mt-4 font-medium">Du har gjort alla pass i planen.</p>}
      <button type="button" onClick={onLeave} className="mt-3 min-h-11 text-sm text-hero-foreground/75 underline underline-offset-4">Sluta följa planen</button>
    </section>
  );
}

function PlanCard({ plan, onFollow, active }: { plan: GuidedPlan; onFollow: () => void; active: boolean }) {
  const [open, setOpen] = useState(false);
  const Icon = icons[plan.activity];
  return (
    <li className="rounded-3xl bg-card p-4 shadow-card">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{plan.title}</p>
          <p className="text-xs text-muted-foreground">{plan.level} · {plan.weeks.length} veckor · {plan.weeks[0].length} pass i veckan</p>
          <p className="mt-1 text-sm text-muted-foreground">{plan.summary}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button className="min-h-11 rounded-full" disabled={active} onClick={onFollow}>{active ? 'Du följer planen' : 'Följ planen'}</Button>
        <Button variant="ghost" className="min-h-11 rounded-full" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Dölj veckor' : 'Visa veckor'}
        </Button>
      </div>
      {open && (
        <ol className="mt-3 space-y-3 border-t pt-3">
          {plan.weeks.map((week, w) => (
            <li key={w}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Vecka {w + 1}</p>
              <ul className="mt-1.5 space-y-2">
                {week.map((session) => (
                  <li key={session.id} className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium"><span className="font-normal text-muted-foreground">Pass {session.session} · </span>{session.title} <span className="font-normal text-muted-foreground">· {minutes(session)}</span></p>
                      <GuidedTimeline workout={session} className="mt-1 h-2" />
                    </div>
                    <Link to={startUrl(session.id)} aria-label={`Starta vecka ${w + 1} pass ${session.session}`} className="grid size-10 shrink-0 place-items-center rounded-full bg-muted"><Play className="size-4" aria-hidden /></Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}

function Stepper({ label, value, step, min, max, format, onChange }: {
  label: string; value: number; step: number; min: number; max: number; format: (v: number) => string; onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-1" role="group" aria-label={label}>
        <button type="button" aria-label={`Minska ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}
          className="grid size-10 place-items-center rounded-full bg-muted text-lg font-semibold disabled:opacity-40">−</button>
        <span className="w-20 text-center text-sm font-semibold tabular-nums" aria-live="polite">{format(value)}</span>
        <button type="button" aria-label={`Öka ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}
          className="grid size-10 place-items-center rounded-full bg-muted text-lg font-semibold disabled:opacity-40">+</button>
      </div>
    </div>
  );
}

function CustomBuilder({ onSave, onCancel }: { onSave: (interval: CustomInterval) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState<CustomInterval>({
    id: crypto.randomUUID(), title: '', activity: 'run', warmup: 300, reps: 6, work: 60, rest: 90, cooldown: 300,
  });
  const update = (patch: Partial<CustomInterval>) => setDraft({ ...draft, ...patch });
  const sec = (v: number) => durationText(v);
  const preview = customWorkout({ ...draft, title: draft.title || 'Eget pass' });
  return (
    <form className="space-y-4 rounded-3xl bg-card p-4 shadow-card" onSubmit={(event) => {
      event.preventDefault();
      onSave({ ...draft, title: draft.title.trim() || `${draft.reps} × ${sec(draft.work)}` });
    }}>
      <input value={draft.title} maxLength={40} placeholder="Namn, till exempel Tisdagsintervaller" aria-label="Namn på passet"
        onChange={(event) => update({ title: event.target.value })}
        className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
      <div role="radiogroup" aria-label="Aktivitet" className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1">
        {(Object.keys(outdoorActivities) as OutdoorActivity[]).map((value) => (
          <button key={value} type="button" role="radio" aria-checked={draft.activity === value} onClick={() => update({ activity: value })}
            className={cn('min-h-10 rounded-xl text-sm font-medium', draft.activity === value ? 'bg-card shadow-sm' : 'text-muted-foreground')}>
            {outdoorActivities[value]}
          </button>
        ))}
      </div>
      <div className="space-y-2.5">
        <Stepper label="Uppvärmning" value={draft.warmup} step={60} min={0} max={1200} format={(v) => v ? sec(v) : 'Ingen'} onChange={(warmup) => update({ warmup })} />
        <Stepper label="Antal intervaller" value={draft.reps} step={1} min={1} max={30} format={(v) => `${v} st`} onChange={(reps) => update({ reps })} />
        <Stepper label={draft.activity === 'run' ? 'Spring' : 'Högre tempo'} value={draft.work} step={15} min={15} max={1200} format={sec} onChange={(work) => update({ work })} />
        <Stepper label={draft.activity === 'run' ? 'Gå' : 'Lugnt'} value={draft.rest} step={15} min={0} max={600} format={(v) => v ? sec(v) : 'Ingen'} onChange={(rest) => update({ rest })} />
        <Stepper label="Nedvarvning" value={draft.cooldown} step={60} min={0} max={1200} format={(v) => v ? sec(v) : 'Ingen'} onChange={(cooldown) => update({ cooldown })} />
      </div>
      <div>
        <p className="mb-1.5 text-xs text-muted-foreground">Totalt {minutes(preview)}</p>
        <GuidedTimeline workout={preview} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="ghost" className="min-h-11 rounded-full" onClick={onCancel}>Avbryt</Button>
        <Button type="submit" className="min-h-11 rounded-full">Spara pass</Button>
      </div>
    </form>
  );
}

export default function GuidedPage() {
  const [active, setActive] = useState(readActivePlan);
  const [custom, setCustom] = useState(readCustomIntervals);
  const [building, setBuilding] = useState(false);

  function follow(planId: string | null) {
    saveActivePlan(planId);
    setActive(readActivePlan());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function storeCustom(list: CustomInterval[]) {
    saveCustomIntervals(list);
    setCustom(readCustomIntervals());
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 pb-10 pt-5">
      <Link to="/app/traning/ute" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand">
        <ArrowLeft className="size-4" aria-hidden />Utepass
      </Link>
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Guidade pass</h1>
        <p className="mt-1 text-sm text-muted-foreground">Rösten säger när du ska öka, sakta ner eller gå. GPS loggar rutten som vanligt.</p>
      </header>

      {active && <ActivePlan key={active.planId} planId={active.planId} since={active.startedAt} onLeave={() => follow(null)} />}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Planer</h2>
        <ul className="space-y-3">
          {PLANS.map((plan) => <PlanCard key={plan.id} plan={plan} active={active?.planId === plan.id} onFollow={() => follow(plan.id)} />)}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Enskilda pass</h2>
        <ul className="space-y-3">{WORKOUTS.map((workout) => <WorkoutRow key={workout.id} workout={workout} />)}</ul>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Egna intervaller</h2>
          {!building && <Button variant="outline" className="min-h-11 rounded-full" onClick={() => setBuilding(true)}><Plus className="size-4" aria-hidden />Skapa</Button>}
        </div>
        {building && <CustomBuilder onCancel={() => setBuilding(false)} onSave={(interval) => {
          storeCustom([interval, ...custom]);
          setBuilding(false);
        }} />}
        {custom.length > 0 ? (
          <ul className="space-y-3">
            {custom.map((interval) => <WorkoutRow key={interval.id} workout={customWorkout(interval)}
              onRemove={() => storeCustom(custom.filter((row) => row.id !== interval.id))} />)}
          </ul>
        ) : !building && <p className="text-sm text-muted-foreground">Bygg ett eget pass med uppvärmning, intervaller och nedvarvning. Det sparas på den här enheten.</p>}
      </section>
    </div>
  );
}
