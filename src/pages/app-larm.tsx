import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { AlarmClock, ChevronLeft, ChevronRight, MoonStar, Plus, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { MissionSetup } from '@/components/alarm/mission-setup';
import type { Alarm } from '@/lib/alarm/contract';
import { alarmPermissions } from '@/lib/alarm/notifications';
import {
  alarmProblem, alarmSnapshot, refreshAlarmNotifications, reloadAlarms, removeAlarm, saveAlarm, subscribeToAlarms,
} from '@/lib/alarm/ring';
import { unlockAlarmAudio } from '@/lib/alarm/playback';
import { ALARM_SOUNDS, soundUrl } from '@/lib/alarm/sounds';
import { nextOccurrence, type AlarmRecord } from '@/lib/alarm/storage';

const WEEKDAYS = [
  { id: 1, short: 'Må', label: 'Måndag' }, { id: 2, short: 'Ti', label: 'Tisdag' },
  { id: 3, short: 'On', label: 'Onsdag' }, { id: 4, short: 'To', label: 'Torsdag' },
  { id: 5, short: 'Fr', label: 'Fredag' }, { id: 6, short: 'Lö', label: 'Lördag' },
  { id: 0, short: 'Sö', label: 'Söndag' },
];
const MISSIONS = { none: 'Inget uppdrag', math: 'Räkna', shake: 'Skaka', photo: 'Fotografera', barcode: 'Skanna streckkod' };
const clock = new Intl.DateTimeFormat('sv-SE', { hour: '2-digit', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat('sv-SE', { weekday: 'long' });
const field = 'min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm';

function newAlarm(): Alarm {
  return {
    id: crypto.randomUUID(), label: '', time: '07:00', days: [], enabled: true,
    smartWindowMin: 0, sound: ALARM_SOUNDS[0].id, mission: { kind: 'none' }, snoozeMin: 0, rampSec: 30,
  };
}

function repeatLabel(days: number[]) {
  if (days.length === 7) return 'Varje dag';
  if (!days.length) return 'En gång';
  if (days.length === 5 && WEEKDAYS.slice(0, 5).every((day) => days.includes(day.id))) return 'Vardagar';
  return WEEKDAYS.filter((day) => days.includes(day.id)).map((day) => day.short).join(' · ');
}

function nextLabel(row: AlarmRecord) {
  const occurrence = nextOccurrence(row, Date.now());
  if (!occurrence) return '';
  const at = new Date(occurrence.at);
  return `${occurrence.reason === 'snooze' ? 'Snooze' : 'Nästa'}: ${weekday.format(at)} ${clock.format(at)}`;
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

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 pb-8 pt-6 sm:px-6">
      <header className="flex items-center gap-2">
        {draft ? (
          <button type="button" aria-label="Tillbaka till larmen" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-muted" onClick={() => edit(null)} disabled={busy}>
            <ChevronLeft className="size-5" />
          </button>
        ) : (
          <Link to="/app/livsstil" aria-label="Till Livsstil" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-muted">
            <ChevronLeft className="size-5" />
          </Link>
        )}
        <h1 className="text-[1.8rem] font-semibold leading-tight tracking-tight">{draft ? (rows.some(({ alarm }) => alarm.id === draft.id) ? 'Redigera larm' : 'Nytt larm') : 'Väckarklocka'}</h1>
      </header>

      {error && <p className="rounded-xl bg-muted p-3 text-sm" role="alert">{error}</p>}
      {problem && (
        <div className="rounded-xl bg-muted p-3 text-sm" role="status">
          <p>{problem}</p>
          <Button variant="link" className="min-h-11 px-0" onClick={() => void refreshAlarmNotifications()}>Försök igen</Button>
        </div>
      )}

      {draft ? (
        <AlarmEditor alarm={draft} onChange={setDraft} busy={busy}
          save={(alarm) => { void unlockAlarmAudio().catch(() => undefined); void run(() => saveAlarm(alarm), true); }}
          remove={rows.some(({ alarm }) => alarm.id === draft.id) ? () => void run(() => removeAlarm(draft.id), true) : undefined} />
      ) : (
        <>
          <PermissionPanel />
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Mina larm</h2>
            <Button className="min-h-11 rounded-xl" disabled={!state || busy} onClick={() => edit(newAlarm())}>
              <Plus className="size-4" aria-hidden /> Nytt larm
            </Button>
          </div>
          {!state && !error && <p role="status" className="text-sm text-muted-foreground">Läser larmen …</p>}
          {state && rows.length === 0 && (
            <div className="rounded-3xl border border-dashed px-5 py-9 text-center">
              <AlarmClock className="mx-auto mb-2 size-7 text-brand" aria-hidden />
              <p className="font-medium">Du har inga larm än</p>
            </div>
          )}
          <ul className="space-y-3">
            {rows.map((row) => {
              const { alarm } = row;
              const title = alarm.label || 'Larm';
              const next = nextLabel(row);
              return (
                <li key={alarm.id} className="flex items-start gap-1 rounded-3xl border bg-card p-3 text-card-foreground shadow-sm">
                  <button type="button" className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl p-2 text-left hover:bg-muted"
                    aria-label={`Redigera ${title}, ${alarm.time}`} onClick={() => edit(alarm)} disabled={busy}>
                    <span className="min-w-0">
                      <span className="block text-4xl font-semibold leading-none tracking-tight tabular-nums">{alarm.time}</span>
                      <span className="mt-1.5 block break-words text-sm font-medium">{title}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">{repeatLabel(alarm.days)} · {MISSIONS[alarm.mission.kind]}</span>
                      {next && <span className="mt-1 block text-xs text-brand">{next}</span>}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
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
          <p className="text-xs text-muted-foreground">Larmen sparas på den här enheten.</p>
        </>
      )}
    </div>
  );
}

function AlarmEditor({ alarm, onChange, busy, save, remove }: {
  alarm: Alarm; onChange: (alarm: Alarm) => void; busy: boolean; save: (alarm: Alarm) => void; remove?: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [preview, setPreview] = useState<HTMLAudioElement>();
  useEffect(() => () => { preview?.pause(); }, [preview]);

  function update(patch: Partial<Alarm>) { onChange({ ...alarm, ...patch }); }
  const [hours, minutes] = alarm.time.split(':');
  function submit(event: FormEvent) {
    event.preventDefault();
    save({ ...alarm, time: `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}` });
  }
  function play() {
    preview?.pause();
    setPreviewError(false);
    const audio = new Audio(soundUrl(alarm.sound));
    audio.volume = 0.4;
    setPreview(audio);
    void audio.play().catch(() => setPreviewError(true));
  }

  return (
    <div className="space-y-4">
      <form id="alarm-editor" onSubmit={submit}>
        <fieldset disabled={busy} className="space-y-4">
          <section className="space-y-4 rounded-3xl border bg-card p-4 shadow-sm">
            <div className="space-y-1.5" role="group" aria-labelledby="alarm-time">
              <p id="alarm-time" className="text-sm font-medium">Tid</p>
              <div className="flex items-center gap-2">
                <Input required aria-label="Timme" inputMode="numeric" pattern="([01]?[0-9]|2[0-3])" maxLength={2}
                  value={hours} onChange={(event) => update({ time: `${event.target.value.replace(/\D/g, '')}:${minutes}` })}
                  className="h-16 w-20 rounded-xl text-center text-3xl tabular-nums" />
                <span className="text-2xl" aria-hidden>:</span>
                <Input required aria-label="Minut" inputMode="numeric" pattern="[0-5]?[0-9]" maxLength={2}
                  value={minutes} onChange={(event) => update({ time: `${hours}:${event.target.value.replace(/\D/g, '')}` })}
                  className="h-16 w-20 rounded-xl text-center text-3xl tabular-nums" />
              </div>
            </div>
            <label className="block space-y-1.5 text-sm font-medium">
              Etikett
              <Input maxLength={70} value={alarm.label} placeholder="Till exempel Vardagsmorgon"
                onChange={(event) => update({ label: event.target.value })} className="min-h-11 rounded-xl" />
            </label>
            <div role="group" aria-labelledby="alarm-repeat" className="space-y-2">
              <p id="alarm-repeat" className="text-sm font-medium">Upprepning</p>
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAYS.map(({ id, short, label }) => (
                  <button key={id} type="button" aria-label={label} aria-pressed={alarm.days.includes(id)}
                    onClick={() => update({ days: alarm.days.includes(id) ? alarm.days.filter((day) => day !== id) : [...alarm.days, id] })}
                    className="min-h-11 rounded-lg border text-sm font-medium hover:bg-muted aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand">
                    {short}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{alarm.days.length ? repeatLabel(alarm.days) : 'Ringer en gång. Välj veckodagar för att upprepa.'}</p>
            </div>
          </section>

          <section className="space-y-4 rounded-3xl border bg-card p-4 shadow-sm">
            <div className="flex items-end gap-2">
              <label className="min-w-0 flex-1 space-y-1.5 text-sm font-medium">
                <span id="alarm-sound">Larmljud</span>
                <select aria-labelledby="alarm-sound" value={alarm.sound} className={field} onChange={(event) => update({ sound: event.target.value })}>
                  {ALARM_SOUNDS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              <Button type="button" variant="outline" className="min-h-11 rounded-xl" onClick={play} aria-label="Provlyssna på larmljud">
                <Volume2 className="size-4" aria-hidden />
              </Button>
            </div>
            {previewError && <p role="status" className="text-sm text-muted-foreground">Kunde inte spela upp tonen.</p>}
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 text-sm font-medium">
                <span id="alarm-ramp">Volymökning</span>
                <select aria-labelledby="alarm-ramp" value={alarm.rampSec} className={field} onChange={(event) => update({ rampSec: Number(event.target.value) as Alarm['rampSec'] })}>
                  <option value="0">Av</option><option value="30">30 sekunder</option><option value="60">60 sekunder</option>
                </select>
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                <span id="alarm-snooze">Snooze</span>
                <select aria-labelledby="alarm-snooze" value={alarm.snoozeMin} className={field} onChange={(event) => update({ snoozeMin: Number(event.target.value) as Alarm['snoozeMin'] })}>
                  <option value="0">Av</option><option value="5">5 minuter</option><option value="9">9 minuter</option><option value="10">10 minuter</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1.5 text-sm font-medium">
              <span id="alarm-smart">Smart väckning</span>
              <select aria-labelledby="alarm-smart" value={alarm.smartWindowMin} className={field} onChange={(event) => update({ smartWindowMin: Number(event.target.value) as Alarm['smartWindowMin'] })}>
                <option value="0">Av</option><option value="10">Upp till 10 minuter tidigare</option>
                <option value="20">Upp till 20 minuter tidigare</option><option value="30">Upp till 30 minuter tidigare</option>
              </select>
              <span className="block text-xs font-normal text-muted-foreground">Nattläget kan väcka dig vid lätt sömn under det valda fönstret.</span>
            </label>
          </section>

        </fieldset>
      </form>

      <fieldset disabled={busy} className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm">
        <MissionSetup value={alarm.mission} onChange={(mission) => update({ mission })} />
      </fieldset>

      <fieldset disabled={busy} className="space-y-3">
        <Button type="submit" form="alarm-editor" className="min-h-12 w-full rounded-xl">Spara larm</Button>
        {remove && (
          confirm
            ? <div className="flex flex-wrap justify-between gap-2">
                <Button type="button" variant="ghost" onClick={() => setConfirm(false)}>Behåll larmet</Button>
                <Button type="button" variant="destructive" onClick={remove}>Bekräfta borttagning</Button>
              </div>
            : <Button type="button" variant="ghost" className="min-h-11 w-full text-destructive" onClick={() => setConfirm(true)}>Ta bort larm</Button>
        )}
      </fieldset>
    </div>
  );
}
