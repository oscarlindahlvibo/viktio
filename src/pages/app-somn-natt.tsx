import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Moon, ArrowLeft, Sunrise } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/components/providers/auth-provider';
import { nextAlarm } from '@/lib/alarm/ring';
import type { Alarm } from '@/lib/alarm/contract';
import { clockText, nextTime } from '@/lib/sleep/model';
import { requestMotion } from '@/lib/sleep/sensors';
import { readDraft, clearDraft, type Draft } from '@/lib/sleep/storage';
import { SleepRecorder, scheduleWake, cancelWake, type Wake } from '@/lib/sleep/recorder';

export default function NightPage() {
  const { user } = useAuth(), navigate = useNavigate();
  const [wakeMode, setWakeMode] = useState('next'), [customTime, setCustomTime] = useState('07:00');
  const [windowMin, setWindowMin] = useState<0 | 10 | 20 | 30>(20), [sound, setSound] = useState(false);
  const [next, setNext] = useState<Awaited<ReturnType<typeof nextAlarm>>>(null);
  const [clock, setClock] = useState(Date.now()), [started, setStarted] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const recorder = useRef<SleepRecorder>(), pending = user ? readDraft(user.id) : null;
  useEffect(() => { void nextAlarm().then(setNext).catch(() => setMessage('Nästa larm kunde inte läsas.')); const timer = setInterval(() => setClock(Date.now()), 1000); return () => { clearInterval(timer); recorder.current?.dispose(); }; }, []);
  const start = async () => {
    if (!user || busy) return;
    setBusy(true); setMessage('');
    let wake: Wake | null = null;
    try {
      await requestMotion();
      if (started && recorder.current) { await recorder.current.start(sound); return; }
      if (wakeMode === 'next') { const current = await nextAlarm(); if (!current) throw new Error('Inget kommande larm finns. Välj egen tid eller ingen väckning.'); wake = { ...current, custom: false }; }
      if (wakeMode === 'custom') {
        const alarm: Alarm = { id: 'sleep-night', label: 'God morgon', time: customTime, days: [], enabled: true, smartWindowMin: windowMin, mission: { kind: 'none' }, sound: 'default', snoozeMin: 0, rampSec: 30 };
        wake = { alarm, at: nextTime(customTime), custom: true };
      }
      await scheduleWake(wake);
      const now = Date.now();
      const draft: Draft = pending && !pending.completed ? pending : { id: crypto.randomUUID(), userId: user.id, start: now, last: now, windows: [], completed: false };
      const rec = new SleepRecorder(draft, wake, (text) => { if (text) setMessage(text); setClock(Date.now()); });
      recorder.current = rec; await rec.start(sound); setStarted(true);
    } catch (e) { await cancelWake(wake).catch(() => undefined); setMessage(e instanceof Error ? e.message : 'Nattläget kunde inte starta.'); }
    finally { setBusy(false); }
  };
  const finish = async () => {
    if (!user || busy) return;
    setBusy(true);
    try {
      if (!recorder.current && pending) recorder.current = new SleepRecorder(pending, null, text => { if (text) setMessage(text); });
      await recorder.current?.finish(); clearDraft(user.id); navigate('/app/somn');
    } catch { setMessage('Natten finns kvar på enheten. Kunde inte spara på servern. Försök igen.'); }
    finally { setBusy(false); }
  };
  if (started) return <div className="fixed inset-0 z-[60] flex flex-col items-center justify-between bg-[#050609] px-7 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))] text-[#9ba2b0]">
    <div className="flex items-center gap-2 text-sm"><Moon size={16} /> Nattläge · {recorder.current?.active ? 'Mäter rörelse' : 'Pausat'}</div>
    <div className="text-center"><p className="text-7xl font-light tabular-nums tracking-tight">{clockText(clock)}</p><p className="mt-5 text-sm">{new Date(clock).toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
    <div className="w-full max-w-sm space-y-4 text-center">{sound && <p className="text-xs">Mikrofonen mäter ljudnivå. Inget ljud sparas.</p>}{message && <p role="status" className="text-sm">{message}</p>}
      {!recorder.current?.active && <Button variant="outline" className="w-full border-slate-700 bg-transparent text-inherit" onClick={start} disabled={busy}>Fortsätt mäta</Button>}
      <button onClick={finish} disabled={busy} className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-[#202633] px-6 text-lg text-[#d0d5df]"><Sunrise size={22} />{busy ? 'Sparar…' : 'God morgon'}</button>
      <p className="text-xs leading-relaxed">Låt appen vara öppen. Om du låser skärmen eller byter app pausas mätningen.</p>
    </div>
  </div>;
  return <main className="mx-auto max-w-lg space-y-6 px-5 pb-10 pt-7">
    <Link to="/app/somn" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground"><ArrowLeft size={18} /> Sömn</Link>
    <div><Moon className="mb-4 size-8 text-primary" /><h1 className="text-3xl font-semibold tracking-tight">En lugnare natt</h1><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Låt telefonens rörelser ge en uppskattning av din sömn. Faserna är inte medicinska mätningar.</p></div>
    {pending && <div className="rounded-2xl border p-4 text-sm"><p>En natt finns sparad på enheten. Avbrottet visas som en lucka.</p><Button variant="outline" className="mt-3" onClick={finish} disabled={busy}>Avsluta och spara natten</Button></div>}
    <fieldset className="space-y-3 rounded-3xl border p-5"><legend className="px-2 font-semibold">Väckning</legend>
      {[['next', next ? `Nästa larm · ${clockText(next.at.getTime())}` : 'Nästa larm · inget valt'], ['custom', 'Egen tid'], ['none', 'Ingen väckning']].map(([value, label]) => <label key={value} className="flex min-h-11 items-center gap-3 text-sm"><input type="radio" name="wake" value={value} checked={wakeMode === value} onChange={() => setWakeMode(value)} />{label}</label>)}
      {wakeMode === 'custom' && <div className="grid grid-cols-2 gap-3"><label className="text-sm">Väckningstid<Input type="time" required value={customTime} onChange={e => setCustomTime(e.target.value)} /></label><label className="text-sm">Smart fönster<select className="mt-1 h-10 w-full rounded-md border bg-background px-2" value={windowMin} onChange={e => setWindowMin(Number(e.target.value) as typeof windowMin)}>{[0, 10, 20, 30].map(n => <option key={n} value={n}>{n ? `${n} min` : 'Av'}</option>)}</select></label></div>}
      <p className="text-xs leading-relaxed text-muted-foreground">Smart väckning söker tre minuter av uppskattad lätt sömn eller vakenhet i fönstret före larmet. Annars används utsatt tid. Egen väckning utanför appen är en lokal notis och kan påverkas av ljudläge och systeminställningar.</p>
    </fieldset>
    <label className="flex items-start gap-3 rounded-2xl border p-4"><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} className="mt-1" /><span className="text-sm font-medium">Mät ljudnivå, frivilligt<span className="mt-2 block text-xs font-normal leading-relaxed text-muted-foreground">Mikrofonen används bara om du väljer detta. Inget ljud spelas in eller sparas. Bara en ljudnivå per fönster och tider, nivåer och antal ljudtoppar sparas. Toppar kan vara snarkning, prat eller annat.</span></span></label>
    <div className="rounded-2xl bg-muted p-5 text-sm leading-relaxed"><h2 className="mb-2 font-semibold">Innan du lägger dig</h2><p>Ladda telefonen och lägg den på madrassen nära kudden, utan att täcka den med kudde eller täcke. Låt appen vara öppen. Skärmen hålls tänd och nattläget är nästan svart.</p><p className="mt-2">Använd ett separat larm om du behöver vara säker på att vakna.</p></div>
    {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
    <Button className="min-h-12 w-full rounded-2xl" disabled={busy || pending?.completed} onClick={start}>{busy ? 'Startar…' : pending ? 'Fortsätt natten' : 'Starta nattläge'}</Button>
  </main>;
}
