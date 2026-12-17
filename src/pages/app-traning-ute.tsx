import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bike, Footprints, Pause, Play, Square, Timer } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { MapFallback, OutdoorMetric, SessionSummary } from '@/components/training/outdoor/session-summary';
import { clockTime, distanceKm, pace, paceUnit } from '@/lib/outdoor/format';
import { nativeTracking, openLocationSettings } from '@/lib/outdoor/location';
import { outdoorActivities, type OutdoorActivity } from '@/lib/outdoor/math';
import { readOutdoorPreferences, saveOutdoorPreferences, type ReportInterval } from '@/lib/outdoor/preferences';
import { getOutdoorSession, saveOutdoorSession, type OutdoorSession } from '@/lib/outdoor/sessions';
import { GPS_GAP_MS } from '@/lib/outdoor/tracker';
import { useOutdoorRecorder } from '@/lib/outdoor/use-recorder';
import { readVoiceSettings } from '@/lib/voice';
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

function Recorder() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [activity, setActivity] = useState<OutdoorActivity>('walk');
  const [preferences, setPreferences] = useState(readOutdoorPreferences);
  const { autoPause, keepAwake, reports } = preferences;
  const recorder = useOutdoorRecorder(activity, autoPause, keepAwake, reports);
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
          <h1 className="text-3xl font-semibold tracking-tight">{outdoorActivities[activity]}</h1>
          <p role="status" className="rounded-full bg-brand-soft px-3 py-1.5 text-center text-xs font-semibold">{status}</p>
        </header>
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
        <label className="block text-sm font-medium">
          Röstrapporter
          <select className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-foreground"
            value={reports} onChange={(event) => setPreferences({ ...preferences, reports: event.target.value as ReportInterval })}>
            <option value="km">Varje kilometer</option>
            <option value="half">Varje halv kilometer</option>
            <option value="time">Var femte minut i rörelse</option>
            <option value="off">Av</option>
          </select>
        </label>
        {!readVoiceSettings().enabled && <p className="text-xs text-muted-foreground">Rösten är avstängd i dina gemensamma röstinställningar.</p>}
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
          Pausa automatiskt när du står still
          <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={autoPause}
            onChange={(event) => setPreferences({ ...preferences, autoPause: event.target.checked })} />
        </label>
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
      {id ? <SavedSession key={`${user?.id}:${id}`} id={id} fromHistory={params.get('fran') === 'historik'} /> : <Recorder key={user?.id} />}
    </div>
  );
}
