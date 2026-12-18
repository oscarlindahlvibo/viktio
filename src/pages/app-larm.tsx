import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { AlarmClock, Bell, CalendarDays, ChevronLeft, MoonStar, Music, Play, Plus, Timer, Vibrate, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { MissionSetup } from '@/components/alarm/mission-setup';
import { alarmOutput, type Alarm, type AlarmOutput } from '@/lib/alarm/contract';
import { alarmPermissions } from '@/lib/alarm/notifications';
import {
  alarmProblem, alarmSnapshot, refreshAlarmNotifications, reloadAlarms, removeAlarm, saveAlarm, subscribeToAlarms,
} from '@/lib/alarm/ring';
import { unlockAlarmAudio } from '@/lib/alarm/playback';
import { ALARM_SOUNDS, soundUrl } from '@/lib/alarm/sounds';
import { nextOccurrence, type AlarmRecord } from '@/lib/alarm/storage';
import { nextRingTime } from '@/lib/alarm/schedule';

const WEEKDAYS = [
  { id: 1, short: 'Må', label: 'Måndag' }, { id: 2, short: 'Ti', label: 'Tisdag' },
  { id: 3, short: 'On', label: 'Onsdag' }, { id: 4, short: 'To', label: 'Torsdag' },
  { id: 5, short: 'Fr', label: 'Fredag' }, { id: 6, short: 'Lö', label: 'Lördag' },
  { id: 0, short: 'Sö', label: 'Söndag' },
];
const MISSIONS = { none: 'Inget uppdrag', math: 'Räkna', shake: 'Skaka', photo: 'Fotografera', barcode: 'Skanna streckkod' };
const clock = new Intl.DateTimeFormat('sv-SE', { hour: '2-digit', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat('sv-SE', { weekday: 'long' });

function newAlarm(): Alarm {
  return {
    id: crypto.randomUUID(), label: '', time: '07:00', days: [], enabled: true,
    smartWindowMin: 0, sound: ALARM_SOUNDS[0].id, mission: { kind: 'none' }, snoozeMin: 0, rampSec: 30, output: 'both',
  };
}

function repeatLabel(days: number[]) {
  if (days.length === 7) return 'Varje dag';
  if (!days.length) return 'En gång';
  if (days.length === 5 && WEEKDAYS.slice(0, 5).every((day) => days.includes(day.id))) return 'Vardagar';
  return WEEKDAYS.filter((day) => days.includes(day.id)).map((day) => day.short).join(' · ');
}

function PermissionPanel() {
  const native = Capacitor.isNativePlatform();
  const [permission, setPermission] = useState<Awaited<ReturnType<typeof alarmPermissions>>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!native) return;
    let disposed = false;
    const update = () => {
      void alarmPermissions().then((value) => { if (!disposed) setPermission(value); })
        .catch(() => { if (!disposed) setError('Kunde inte läsa av notisbehörigheten.'); });
    };
    update();
    const listen = App.addListener('appStateChange', ({ isActive }) => { if (isActive) update(); });
    return () => {
      disposed = true;
      void listen.then((handle) => handle.remove()).catch(() => undefined);
    };
  }, [native]);

  async function ask() {
    setBusy(true);
    setError('');
    try {
      if (!permission?.notifications) await LocalNotifications.requestPermissions();
      else if (!permission.exact) await LocalNotifications.changeExactNotificationSetting();
      const value = await alarmPermissions();
      setPermission(value);
      void refreshAlarmNotifications();
      if (!value.notifications) setError('Tillåt Viktios notiser i telefonens inställningar för att få larmnotiser.');
    } catch {
      setError('Kunde inte uppdatera behörigheten. Kontrollera telefonens inställningar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="rounded-2xl bg-brand-soft px-4 py-3.5 text-sm text-brand">
      <div className="flex items-start gap-3">
        <MoonStar className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div className="space-y-1">
          <h2 className="font-semibold">{native ? 'När appen ligger i bakgrunden' : 'Larm i webbläsaren'}</h2>
          <p>
            {native
              ? 'Viktio använder notiser med ljud för att väcka dig. Tryck på notisen för att öppna uppdraget. Telefonens ljudläge och notisinställningar styr om notisen hörs.'
              : 'Larmet ringer bara medan sidan är öppen. På vissa enheter behöver du trycka på sidan innan ljud kan spelas.'}
          </p>
          {native && !permission?.notifications && (
            <Button className="mt-2 min-h-11" size="sm" onClick={() => void ask()} disabled={busy}>
              Tillåt larmnotiser
            </Button>
          )}
          {native && permission?.notifications && !permission.exact && (
            <>
              <p>Ge Viktio behörighet för exakta larm så att Android kan schemalägga den valda tiden.</p>
              <Button className="mt-2 min-h-11" size="sm" onClick={() => void ask()} disabled={busy}>
                Öppna inställningar för exakta larm
              </Button>
            </>
          )}
          {error && <p role="status">{error}</p>}
        </div>
      </div>
    </aside>
  );
}

export default function AlarmPage() {
  const state = useSyncExternalStore(subscribeToAlarms, alarmSnapshot);
  const problem = useSyncExternalStore(subscribeToAlarms, alarmProblem);
  const [draft, setDraft] = useState<Alarm | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { void reloadAlarms().catch(() => setError('Kunde inte läsa larmen från enheten.')); }, []);

  function edit(value: Alarm | null) {
    setError('');
    setDraft(value);
    window.scrollTo(0, 0);
  }

  async function run(operation: () => Promise<void>, close = false) {
    setBusy(true);
    setError('');
    try {
      await operation();
      if (close) edit(null);
    } catch {
      setError('Ändringen kunde inte sparas på enheten. Försök igen.');
    } finally {
      setBusy(false);
    }
  }

  const rows = [...(state?.rows ?? [])].sort((a, b) => a.alarm.time.localeCompare(b.alarm.time));
  const upcoming = rows
    .map((row) => ({ row, occurrence: nextOccurrence(row, Date.now()) }))
    .filter((entry): entry is { row: AlarmRecord; occurrence: NonNullable<ReturnType<typeof nextOccurrence>> } => Boolean(entry.occurrence))
    .sort((a, b) => a.occurrence.at - b.occurrence.at)[0];
  const editing = draft && rows.some(({ alarm }) => alarm.id === draft.id);

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 pb-10 pt-4 sm:px-6">
      <header className="flex items-center gap-1">
        {draft ? (
          <button type="button" aria-label="Tillbaka till larmen" className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-muted" onClick={() => edit(null)} disabled={busy}>
            <ChevronLeft className="size-5" />
          </button>
        ) : (
          <Link to="/app/somn" aria-label="Till Sömn" className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-muted">
            <ChevronLeft className="size-5" />
          </Link>
        )}
        <h1 className="text-title font-semibold tracking-tight">{draft ? (editing ? 'Redigera larm' : 'Nytt larm') : 'Väckarklocka'}</h1>
      </header>

      {error && <p className="rounded-2xl bg-muted p-3 text-sm" role="alert">{error}</p>}
      {problem && (
        <div className="rounded-2xl bg-muted p-3 text-sm" role="status">
          <p>{problem}</p>
          <Button variant="link" className="min-h-11 px-0" onClick={() => void refreshAlarmNotifications()}>Försök igen</Button>
        </div>
      )}

      {draft ? (
        <AlarmEditor alarm={draft} onChange={setDraft} busy={busy}
          save={(alarm) => { void unlockAlarmAudio().catch(() => undefined); void run(() => saveAlarm(alarm), true); }}
          remove={editing ? () => void run(() => removeAlarm(draft.id), true) : undefined} />
      ) : (
        <>
          <section aria-label="Nästa larm" className="brand-hero relative isolate overflow-hidden rounded-[2rem] px-5 py-6 shadow-card">
            <div className="brand-orbit absolute -right-20 -top-20 -z-10 size-64" aria-hidden="true" />
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-hero-accent">{upcoming ? (upcoming.occurrence.reason === 'snooze' ? 'Snooze' : 'Nästa larm') : 'Inga aktiva larm'}</p>
            {upcoming ? <>
              <p className="mt-2 text-[3.75rem] font-light leading-none tracking-tight tabular-nums">{clock.format(new Date(upcoming.occurrence.at))}</p>
              <p className="mt-2 text-sm text-hero-foreground/80">{untilText(upcoming.occurrence.at)} · {weekday.format(new Date(upcoming.occurrence.at))}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <HeroChip>{upcoming.row.alarm.label || 'Larm'}</HeroChip>
                <HeroChip><OutputIcon output={alarmOutput(upcoming.row.alarm)} />{OUTPUTS[alarmOutput(upcoming.row.alarm)]}</HeroChip>
                {upcoming.row.alarm.mission.kind !== 'none' && <HeroChip>{MISSIONS[upcoming.row.alarm.mission.kind]}</HeroChip>}
              </div>
            </> : <p className="mt-2 text-sm text-hero-foreground/80">Slå på ett larm eller skapa ett nytt.</p>}
          </section>

          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Mina larm</h2>
            <Button className="min-h-11 rounded-full px-4" disabled={!state || busy} onClick={() => edit(newAlarm())}>
              <Plus className="size-4" aria-hidden /> Nytt larm
            </Button>
          </div>
          {!state && !error && <p role="status" className="text-sm text-muted-foreground">Läser larmen …</p>}
          {state && rows.length === 0 && (
            <button type="button" onClick={() => edit(newAlarm())} className="w-full rounded-3xl bg-card px-5 py-9 text-center shadow-card tap-scale">
              <AlarmClock className="mx-auto mb-2 size-7 text-brand" aria-hidden />
              <p className="font-medium">Skapa ditt första larm</p>
              <p className="mt-1 text-sm text-muted-foreground">Välj tid, signal och om du vill lösa ett uppdrag för att stänga av det.</p>
            </button>
          )}
          <ul className="space-y-3">
            {rows.map((row) => {
              const { alarm } = row;
              const title = alarm.label || 'Larm';
              return (
                <li key={alarm.id} className={`flex items-center gap-2 rounded-3xl bg-card p-4 pr-3 text-card-foreground shadow-card transition-opacity ${alarm.enabled ? '' : 'opacity-60'}`}>
                  <button type="button" className="min-w-0 flex-1 text-left" aria-label={`Redigera ${title}, ${alarm.time}`} onClick={() => edit(alarm)} disabled={busy}>
                    <span className="flex items-baseline gap-3">
                      <span className="text-[2.6rem] font-light leading-none tracking-tight tabular-nums">{alarm.time}</span>
                      <span className="min-w-0 truncate text-sm font-medium">{title}</span>
                    </span>
                    <span className="mt-3 flex items-center gap-3">
                      <DayDots days={alarm.days} />
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <OutputIcon output={alarmOutput(alarm)} />
                        {alarm.mission.kind !== 'none' && <span className="rounded-full bg-category-nutrition-soft px-2 py-0.5 text-[11px] font-medium text-category-nutrition">{MISSIONS[alarm.mission.kind]}</span>}
                      </span>
                    </span>
                  </button>
                  <label className="grid min-h-11 min-w-11 cursor-pointer place-items-center">
                    <Switch checked={alarm.enabled} aria-label={`${title}, ${alarm.time}, på eller av`} disabled={busy}
                      onCheckedChange={(enabled) => {
                        if (enabled) void unlockAlarmAudio().catch(() => undefined);
                        void run(() => saveAlarm({ ...alarm, enabled }));
                      }} />
                  </label>
                </li>
              );
            })}
          </ul>
          <PermissionPanel />
        </>
      )}
    </div>
  );
}

const OUTPUTS: Record<AlarmOutput, string> = { both: 'Ljud och vibration', vibration: 'Bara vibration', sound: 'Bara ljud' };

function untilText(at: number) {
  const min = Math.max(0, Math.round((at - Date.now()) / 60_000));
  if (min < 60) return `Om ${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `Om ${h} h ${min % 60} min` : `Om ${Math.round(h / 24)} dagar`;
}

function HeroChip({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-hero-foreground/10 px-3 py-1.5 font-medium">{children}</span>;
}

function OutputIcon({ output }: { output: AlarmOutput }) {
  return <span className="inline-flex gap-0.5" aria-label={OUTPUTS[output]}>
    {output !== 'vibration' && <Volume2 className="size-3.5" aria-hidden />}
    {output !== 'sound' && <Vibrate className="size-3.5" aria-hidden />}
  </span>;
}

function DayDots({ days }: { days: number[] }) {
  if (!days.length) return <span className="text-xs text-muted-foreground">En gång</span>;
  return <span className="flex gap-1" aria-label={repeatLabel(days)}>
    {WEEKDAYS.map(({ id, short }) => (
      <span key={id} aria-hidden className={`grid size-5 place-items-center rounded-full text-[10px] font-semibold ${days.includes(id) ? 'bg-brand text-primary-foreground' : 'text-muted-foreground'}`}>{short[0]}</span>
    ))}
  </span>;
}

function Chips<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([option, text]) => (
        <button key={String(option)} type="button" role="radio" aria-checked={value === option} onClick={() => onChange(option)}
          className={`min-h-10 rounded-full px-4 text-sm font-medium transition-colors ${value === option ? 'bg-brand text-primary-foreground' : 'bg-muted text-foreground hover:bg-muted/70'}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

function Setting({ icon, title, hint, children }: { icon: React.ReactNode; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3 py-4 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">{icon}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{title}</p>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

const PRESETS = [['Vardagar', [1, 2, 3, 4, 5]], ['Helg', [6, 0]], ['Varje dag', [0, 1, 2, 3, 4, 5, 6]]] as const;

function AlarmEditor({ alarm, onChange, busy, save, remove }: {
  alarm: Alarm; onChange: (alarm: Alarm) => void; busy: boolean; save: (alarm: Alarm) => void; remove?: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [preview, setPreview] = useState<HTMLAudioElement>();
  useEffect(() => () => { preview?.pause(); }, [preview]);

  function update(patch: Partial<Alarm>) { onChange({ ...alarm, ...patch }); }
  const output = alarmOutput(alarm);
  const valid = /^([01]\d|2[0-3]):[0-5]\d$/.test(alarm.time);
  const ringsAt = valid ? nextRingTime({ ...alarm, enabled: true }, new Date()) : null;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (valid) save(alarm);
  }
  function play(sound: string) {
    preview?.pause();
    setPreviewError(false);
    const audio = new Audio(soundUrl(sound));
    audio.volume = 0.4;
    setPreview(audio);
    void audio.play().catch(() => setPreviewError(true));
  }
  const sameDays = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((d) => b.includes(d));

  return (
    <div className="space-y-4">
      <form id="alarm-editor" onSubmit={submit}>
        <fieldset disabled={busy} className="space-y-4">
          <section className="brand-hero relative isolate overflow-hidden rounded-[2rem] px-5 pb-5 pt-6 text-center shadow-card">
            <div className="brand-orbit absolute -left-24 -top-24 -z-10 size-72" aria-hidden="true" />
            <label htmlFor="alarm-time" className="text-xs font-semibold uppercase tracking-[.18em] text-hero-accent">Väck mig</label>
            <input id="alarm-time" type="time" required value={alarm.time} onChange={(event) => update({ time: event.target.value })}
              className="mx-auto mt-1 block w-full max-w-[16rem] appearance-none bg-transparent text-center text-[4.5rem] font-light leading-none tracking-tight tabular-nums text-hero-foreground outline-none [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:hidden" />
            <p className="mt-2 text-sm text-hero-foreground/80">{ringsAt ? `${untilText(ringsAt.getTime())} · ${weekday.format(ringsAt)}` : 'Välj en tid'}</p>
            <input maxLength={70} value={alarm.label} placeholder="Namn på larmet" aria-label="Namn på larmet"
              onChange={(event) => update({ label: event.target.value })}
              className="mx-auto mt-4 block min-h-11 w-full max-w-xs rounded-full bg-hero-foreground/10 px-4 text-center text-sm text-hero-foreground outline-none placeholder:text-hero-foreground/60 focus:bg-hero-foreground/20" />
          </section>

          <section className="rounded-3xl bg-card p-4 shadow-card">
            <div className="divide-y divide-border">
              <Setting icon={<CalendarDays className="size-4" />} title="Upprepa" hint={alarm.days.length ? repeatLabel(alarm.days) : 'Ringer en gång'}>
                <div className="flex justify-between gap-1">
                  {WEEKDAYS.map(({ id, short, label }) => (
                    <button key={id} type="button" aria-label={label} aria-pressed={alarm.days.includes(id)}
                      onClick={() => update({ days: alarm.days.includes(id) ? alarm.days.filter((day) => day !== id) : [...alarm.days, id] })}
                      className="grid size-10 place-items-center rounded-full bg-muted text-sm font-semibold transition-colors aria-pressed:bg-brand aria-pressed:text-primary-foreground">
                      {short}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map(([text, days]) => (
                    <button key={text} type="button" onClick={() => update({ days: sameDays(alarm.days, days) ? [] : [...days] })}
                      className={`min-h-9 rounded-full border px-3 text-xs font-medium ${sameDays(alarm.days, days) ? 'border-brand text-brand' : 'border-border text-muted-foreground'}`}>
                      {text}
                    </button>
                  ))}
                </div>
              </Setting>

              <Setting icon={<Bell className="size-4" />} title="Signal"
                hint={output === 'vibration' ? 'Tyst larm. På iPhone följer vibrationen inställningen för haptik.' : undefined}>
                <div role="radiogroup" aria-label="Signal" className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1">
                  {(['both', 'vibration', 'sound'] as const).map((value) => (
                    <button key={value} type="button" role="radio" aria-checked={output === value} onClick={() => update({ output: value })}
                      className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-medium transition-colors ${output === value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}>
                      <OutputIcon output={value} />{{ both: 'Båda', vibration: 'Vibration', sound: 'Ljud' }[value]}
                    </button>
                  ))}
                </div>
              </Setting>

              {output !== 'vibration' && (
                <Setting icon={<Music className="size-4" />} title="Ljud">
                  <div role="radiogroup" aria-label="Larmljud" className="grid gap-2">
                    {ALARM_SOUNDS.map(({ id, label }) => (
                      <div key={id} className={`flex items-center gap-2 rounded-2xl border p-1.5 pl-4 transition-colors ${alarm.sound === id ? 'border-brand bg-brand-soft' : 'border-border'}`}>
                        <button type="button" role="radio" aria-checked={alarm.sound === id} onClick={() => update({ sound: id })} className="min-h-10 flex-1 text-left text-sm font-medium">{label}</button>
                        <button type="button" aria-label={`Provlyssna ${label}`} onClick={() => play(id)} className="grid size-10 place-items-center rounded-full bg-card shadow-sm"><Play className="size-4" aria-hidden /></button>
                      </div>
                    ))}
                  </div>
                  {previewError && <p role="status" className="text-xs text-muted-foreground">Kunde inte spela upp tonen.</p>}
                  <p className="text-xs font-medium text-muted-foreground">Höj volymen gradvis</p>
                  <Chips label="Volymökning" value={alarm.rampSec} onChange={(rampSec) => update({ rampSec })}
                    options={[[0, 'Av'], [30, '30 s'], [60, '60 s']] as const} />
                </Setting>
              )}

              <Setting icon={<Timer className="size-4" />} title="Snooze">
                <Chips label="Snooze" value={alarm.snoozeMin} onChange={(snoozeMin) => update({ snoozeMin })}
                  options={[[0, 'Av'], [5, '5 min'], [9, '9 min'], [10, '10 min']] as const} />
              </Setting>

              <Setting icon={<MoonStar className="size-4" />} title="Smart väckning" hint="Nattläget kan väcka dig i lätt sömn, upp till så här mycket tidigare.">
                <Chips label="Smart väckning" value={alarm.smartWindowMin} onChange={(smartWindowMin) => update({ smartWindowMin })}
                  options={[[0, 'Av'], [10, '10 min'], [20, '20 min'], [30, '30 min']] as const} />
              </Setting>
            </div>
          </section>
        </fieldset>
      </form>

      <fieldset disabled={busy} className="min-w-0 rounded-3xl bg-card p-4 shadow-card">
        <MissionSetup value={alarm.mission} onChange={(mission) => update({ mission })} />
      </fieldset>

      <fieldset disabled={busy} className="sticky bottom-[calc(var(--app-nav-offset,0px)+0.75rem)] z-10 space-y-2">
        <Button type="submit" form="alarm-editor" disabled={!valid} className="min-h-12 w-full rounded-full shadow-lg">Spara larm</Button>
      </fieldset>
      {remove && (
        confirm
          ? <div className="flex flex-wrap justify-between gap-2">
              <Button type="button" variant="ghost" onClick={() => setConfirm(false)}>Behåll larmet</Button>
              <Button type="button" variant="destructive" onClick={remove}>Bekräfta borttagning</Button>
            </div>
          : <Button type="button" variant="ghost" className="min-h-11 w-full text-destructive" onClick={() => setConfirm(true)}>Ta bort larm</Button>
      )}
    </div>
  );
}
