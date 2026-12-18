import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bike, ChevronRight, Footprints, Headphones, Pause, Play, Square, Timer, X } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { MapFallback, OutdoorMetric, SessionSummary } from '@/components/training/outdoor/session-summary';
import { clockTime, distanceKm, pace, paceUnit } from '@/lib/outdoor/format';
import { nativeTracking, openLocationSettings } from '@/lib/outdoor/location';
import { outdoorActivities, type OutdoorActivity } from '@/lib/outdoor/math';
import { readOutdoorPreferences, REPORT_INTERVALS, REPORT_STATS, saveOutdoorPreferences } from '@/lib/outdoor/preferences';
import { getOutdoorSession, saveOutdoorSession, type OutdoorSession } from '@/lib/outdoor/sessions';
import { GPS_GAP_MS } from '@/lib/outdoor/tracker';
import { useOutdoorRecorder } from '@/lib/outdoor/use-recorder';
import { durationText, findWorkout, guidedState, stepLabel, totalSeconds, type GuidedWorkout } from '@/lib/outdoor/guided';
import { GuidedTimeline, STEP_COLORS } from '@/components/training/outdoor/guided-timeline';
import { readVoiceSettings, voiceSupported } from '@/lib/voice';
import { VoicePicker } from '@/components/voice-picker';
import { cn } from '@/lib/utils';

const RouteMap = lazy(() => import('@/components/training/outdoor/route-map'));
const icons = { walk: Footprints, run: Timer, bike: Bike };
const historyUrl = '/app/traning?vy=historik';

function BackToTraining({ to = '/app/traning', label = 'Träning' }: { to?: string; label?: string }) {
  return <Link to={to} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand">
    <ArrowLeft className="size-4" aria-hidden />{label}
  </Link>;
}

function ConfirmAction({ trigger, title, description, accept, onAccept }: {
  trigger: React.ReactNode; title: string; description: string; accept: string; onAccept: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] rounded-3xl sm:rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Tillbaka</AlertDialogCancel>
          <AlertDialogAction onClick={onAccept}>{accept}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function SavedSession({ id, fromHistory }: { id: string; fromHistory: boolean }) {
  const { user } = useAuth();
  const [session, setSession] = useState<OutdoorSession | null>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setFailed(false);
    void getOutdoorSession(user.id, id).then((row) => {
      if (active) setSession(row);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [id, user, retry]);

  return (
    <>
      {fromHistory ? <BackToTraining to={historyUrl} label="Historik" /> : <BackToTraining />}
      <h1 className="mb-3 text-3xl font-semibold tracking-tight">Utepass</h1>
      {session ? <SessionSummary session={session} /> : failed ? (
        <div role="status">
          <p>Passet kunde inte hämtas.</p>
          <Button variant="ghost" onClick={() => setRetry((value) => value + 1)}>Försök igen</Button>
        </div>
      ) : <p role="status">{session === null ? 'Passet hittades inte.' : 'Hämtar passet …'}</p>}
    </>
  );
}

function GuidedNow({ guide, elapsed }: { guide: GuidedWorkout; elapsed: number }) {
  const state = guidedState(guide, elapsed);
  const next = guide.steps[state.index + 1];
  return (
    <section aria-label="Guidat pass" className="rounded-3xl bg-card p-4 text-card-foreground shadow-card">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs text-muted-foreground">{guide.title}</p>
          <p className="flex items-center gap-2 text-2xl font-semibold">
            {state.step && <span className={cn('size-3 rounded-full', STEP_COLORS[state.step.kind])} aria-hidden />}
            {state.step ? stepLabel(state.step.kind, guide.activity) : 'Klart'}
          </p>
        </div>
        {state.step && <p className="text-4xl font-light tabular-nums" aria-label={`${state.remaining} sekunder kvar av steget`}>{clockTime(state.remaining)}</p>}
      </div>
      <GuidedTimeline workout={guide} progress={state.progress} className="mt-3" />
      <p className="mt-2 text-xs text-muted-foreground">
        {state.done ? 'Det guidade passet är klart. GPS fortsätter tills du avslutar.'
          : next ? `Sedan: ${stepLabel(next.kind, guide.activity).toLocaleLowerCase('sv-SE')} ${durationText(next.seconds)}` : 'Sista steget'}
      </p>
    </section>
  );
}

function Recorder() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [guide] = useState(() => findWorkout(params.get('guide')));
  const [activity, setActivity] = useState<OutdoorActivity>(guide?.activity ?? 'walk');
  const [preferences, setPreferences] = useState(readOutdoorPreferences);
  const { reports, stats, keepAwake } = preferences;
  // Auto-pause would stop the clock during walking breaks, so guided passes never use it.
  const autoPause = guide ? false : preferences.autoPause;
  const recorder = useOutdoorRecorder(activity, autoPause, keepAwake, reports, stats, guide);
  const [summary, setSummary] = useState<OutdoorSession>();
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [saveError, setSaveError] = useState(false);
  const inProgress = recorder.phase === 'running' || recorder.phase === 'paused';
  const dirty = inProgress || Boolean(summary);

  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const leaveFromMenu = (event: MouseEvent) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const link = event.target.closest('nav[aria-label="Huvudmeny"] a');
      if (link && (savingRef.current || !window.confirm('Vill du lämna utepasset? Osparade uppgifter försvinner.'))) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', leaveFromMenu, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', leaveFromMenu, true);
    };
  }, [dirty]);

  async function save() {
    if (!user || !summary || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      const { error } = await saveOutdoorSession(summary);
      if (error) throw error;
      navigate(`/app/traning/ute?pass=${summary.id}&fran=historik`, { replace: true });
    } catch {
      setSaveError(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (summary) {
    const canSave = summary.moving_seconds > 0 && summary.distance_m > 0;
    return (
      <>
        <h1 className="mb-2 text-3xl font-semibold tracking-tight">Passammanfattning</h1>
        <SessionSummary session={summary} />
        {!canSave && <p className="mt-4 text-sm text-muted-foreground">För lite rörelse registrerades för att spara passet.</p>}
        {saveError && <p role="alert" className="mt-4 text-sm text-destructive">Passet kunde inte sparas. Försök igen.</p>}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <ConfirmAction trigger={<Button variant="outline" className="h-12" disabled={saving}>Kasta pass</Button>}
            title="Kasta passet?" description="Rutten och mätvärdena försvinner."
            accept="Kasta pass" onAccept={() => navigate('/app/traning', { replace: true })} />
          <Button className="h-12" disabled={!canSave || saving || !user} onClick={() => void save()}>{saving ? 'Sparar …' : 'Spara pass'}</Button>
        </div>
      </>
    );
  }

  if (inProgress) {
    const { track, issue } = recorder;
    const paused = recorder.phase === 'paused';
    const signalLost = Boolean(track.position && recorder.now - track.position.time > GPS_GAP_MS);
    const moving = track.speed.reduce((sum, step) => ({ meters: sum.meters + step.meters, seconds: sum.seconds + step.seconds }), { meters: 0, seconds: 0 });
    const status = paused ? 'Pausat' : issue === 'denied' ? 'Platsåtkomst saknas'
      : issue || signalLost ? 'Svag eller saknad GPS-signal'
        : !track.anchor ? 'Söker GPS' : track.autoPaused ? 'Autopaus' : 'Pågår';
    const currentPace = paused || !track.anchor || track.stillSince !== null || signalLost ? '–'
      : pace(activity, moving.meters, moving.seconds);

    return (
      <div className="space-y-4">
        <header className="flex items-center justify-between gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">{guide ? guide.title : outdoorActivities[activity]}</h1>
          <p role="status" className="rounded-full bg-brand-soft px-3 py-1.5 text-center text-xs font-semibold">{status}</p>
        </header>
        {guide && <GuidedNow guide={guide} elapsed={recorder.activeElapsed} />}
        <dl className="grid grid-cols-2 gap-3">
          <OutdoorMetric label="Tid" value={clockTime(recorder.elapsed)} />
          <OutdoorMetric label="Distans" value={distanceKm(track.meters)} unit="km" />
          <OutdoorMetric label={activity === 'bike' ? 'Nuvarande hastighet' : 'Aktuellt tempo'} value={currentPace} unit={paceUnit(activity)} />
          <OutdoorMetric label={activity === 'bike' ? 'Snitthastighet' : 'Snittempo'} value={pace(activity, track.meters, track.seconds)} unit={paceUnit(activity)} />
        </dl>
        <Suspense fallback={<MapFallback />}>
          <RouteMap route={track.route} position={track.position?.coordinate} />
        </Suspense>
        <div className="grid grid-cols-2 gap-3">
          <Button className="h-12 gap-2" onClick={paused ? recorder.resume : recorder.pause}>
            {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
            {paused ? 'Fortsätt' : 'Pausa'}
          </Button>
          <ConfirmAction trigger={<Button variant="outline" className="h-12 gap-2"><Square className="size-4" aria-hidden />Avsluta</Button>}
            title="Avsluta utepasset?" description="Spårningen upphör och du får se din sammanfattning."
            accept="Avsluta pass" onAccept={() => setSummary(recorder.finish(profile?.current_weight_kg ?? 75))} />
        </div>
        {!paused && (issue || signalLost) && (
          <div className="rounded-3xl bg-card p-4 text-sm shadow-card">
            <p>{issue === 'denied' ? 'Tillåt platsåtkomst och försök sedan igen.' : 'Sök en plats med fri sikt för bättre GPS-signal.'}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {nativeTracking && issue === 'denied' && <Button variant="outline" onClick={() => void openLocationSettings().catch(() => undefined)}>Öppna inställningar</Button>}
              <Button variant="outline" onClick={recorder.retryLocation}>Försök igen</Button>
            </div>
          </div>
        )}
        {recorder.wakeError && <p role="status" className="text-sm text-muted-foreground">Enheten kunde inte hålla skärmen tänd.</p>}
        {!nativeTracking && <p className="text-sm text-muted-foreground">På webben spåras passet medan sidan är öppen och synlig. Använd telefonappen för spårning med låst skärm.</p>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <BackToTraining />
      <h1 className="text-3xl font-semibold tracking-tight">Starta utepass</h1>
      {guide ? (
        <section aria-label="Valt guidat pass" className="rounded-3xl bg-card p-4 text-card-foreground shadow-card">
          <div className="flex items-start gap-3">
            <Headphones className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{guide.title}</p>
              <p className="text-sm text-muted-foreground">{Math.round(totalSeconds(guide) / 60)} min · {guide.summary}</p>
            </div>
            <button type="button" aria-label="Ta bort guidningen" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-muted"
              onClick={() => setParams({}, { replace: true })}>
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <GuidedTimeline workout={guide} className="mt-3" />
          <p className="mt-2 text-xs text-muted-foreground">Rösten säger när du ska byta, även om rapporterna nedan är avstängda. Autopaus används inte i guidade pass.</p>
        </section>
      ) : params.get('guide') ? (
        <p role="status" className="text-sm text-muted-foreground">Det guidade passet finns inte längre. Du kan köra ett fritt pass.</p>
      ) : (
        <Link to="/app/traning/guidat" className="flex min-h-14 items-center gap-3 rounded-3xl bg-card px-4 py-3 shadow-card">
          <Headphones className="size-5 shrink-0 text-brand" aria-hidden />
          <span className="flex-1">
            <span className="block text-sm font-semibold">Guidat pass</span>
            <span className="block text-xs text-muted-foreground">Intervaller och planer med röstcoach</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      )}
      <fieldset>
        <legend className="mb-2 font-semibold">Aktivitet</legend>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(outdoorActivities) as OutdoorActivity[]).map((value) => {
            const Icon = icons[value];
            return (
              <button key={value} type="button" aria-pressed={activity === value} onClick={() => setActivity(value)}
                className={cn('grid min-h-24 justify-items-center gap-2 rounded-3xl border p-3 text-sm font-semibold shadow-card',
                  activity === value ? 'border-brand bg-brand-soft text-foreground' : 'border-border bg-card text-card-foreground')}>
                <Icon className="size-6 self-end text-brand" aria-hidden />
                {outdoorActivities[value]}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="space-y-3 rounded-3xl bg-card p-4 text-card-foreground shadow-card">
        <div className="space-y-2">
          <p id="report-every" className="text-sm font-medium">Röstrapporter</p>
          <div role="radiogroup" aria-labelledby="report-every" className="flex flex-wrap gap-2">
            {REPORT_INTERVALS.map(([value, label]) => (
              <button key={value} type="button" role="radio" aria-checked={reports === value}
                onClick={() => setPreferences({ ...preferences, reports: value })}
                className={cn('min-h-10 rounded-full px-3.5 text-sm font-medium transition-colors', reports === value ? 'bg-brand text-primary-foreground' : 'bg-muted text-foreground')}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {reports !== 'off' && (
          <div className="space-y-2">
            <p id="report-stats" className="text-sm font-medium">Vad rösten säger</p>
            <div role="group" aria-labelledby="report-stats" className="flex flex-wrap gap-2">
              {REPORT_STATS.filter(([value]) => activity !== 'bike' || value !== 'splitPace').map(([value, label]) => {
                const on = stats.includes(value);
                return (
                  <button key={value} type="button" aria-pressed={on}
                    onClick={() => setPreferences({ ...preferences, stats: on ? stats.filter((s) => s !== value) : [...stats, value] })}
                    className={cn('min-h-10 rounded-full border px-3.5 text-sm font-medium transition-colors', on ? 'border-brand bg-brand-soft text-brand' : 'border-border text-muted-foreground')}>
                    {activity === 'bike' && value === 'avgPace' ? 'Snitthastighet' : label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">Rösten säger alltid hur långt eller länge du har kommit.</p>
          </div>
        )}
        {!readVoiceSettings().enabled && <p className="text-xs text-muted-foreground">Rösten är avstängd i dina gemensamma röstinställningar.</p>}
        {(reports !== 'off' || guide) && readVoiceSettings().enabled && voiceSupported() && (
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium">
              Välj röst <span className="text-xs text-muted-foreground group-open:hidden">Visa</span>
            </summary>
            <div className="pt-1"><VoicePicker /></div>
          </details>
        )}
        {!guide && <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
          Pausa automatiskt när du står still
          <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={autoPause}
            onChange={(event) => setPreferences({ ...preferences, autoPause: event.target.checked })} />
        </label>}
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
          Håll skärmen tänd
          <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={keepAwake}
            onChange={(event) => setPreferences({ ...preferences, keepAwake: event.target.checked })} />
        </label>
      </div>
      {!nativeTracking && <p className="text-sm text-muted-foreground">På webben spåras passet medan sidan är öppen och synlig. Använd telefonappen för spårning med låst skärm.</p>}
      <Button className="h-12 w-full gap-2" onClick={() => {
        saveOutdoorPreferences(preferences);
        recorder.start();
      }}><Play className="size-4" aria-hidden />Starta {outdoorActivities[activity].toLocaleLowerCase('sv-SE')}</Button>
    </div>
  );
}

export default function OutdoorPage() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const id = params.get('pass');
  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-5">
      {id ? <SavedSession key={`${user?.id}:${id}`} id={id} fromHistory={params.get('fran') === 'historik'} /> : <Recorder key={`${user?.id}:${params.get('guide') ?? ''}`} />}
    </div>
  );
}
