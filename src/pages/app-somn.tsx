import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlarmClock, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/providers/auth-provider';
import { supabase } from '@/lib/supabase/client';
import { NightChart } from '@/components/sleep/night-chart';
import { clockText, durationText, historySummary, metrics, TAGS, type SleepSession } from '@/lib/sleep/model';
import { clearDraft, loadSessions, readDraft, saveDraft, sessionFromDraft } from '@/lib/sleep/storage';

export default function SleepPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<SleepSession[]>([]), [selected, setSelected] = useState<string>(), [days, setDays] = useState(7);
  const [message, setMessage] = useState(''), [loading, setLoading] = useState(true), [saving, setSaving] = useState(false);
  const draft = user ? readDraft(user.id) : null;
  useEffect(() => {
    if (!user) return;
    let mounted = true;
    loadSessions(user.id).then(data => { if (mounted) setRows(data); }).catch(() => { if (mounted) setMessage('Historiken kunde inte hämtas. Försök igen senare.'); }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [user]);
  const session = rows.find(r => r.id === selected) ?? (draft ? sessionFromDraft(draft, draft.completed ? draft.last : Date.now()) : rows[0]);
  const m = session ? metrics(session.stages, Date.parse(session.started_at), Date.parse(session.ended_at)) : null;
  const cutoff = new Date(); cutoff.setHours(0, 0, 0, 0); cutoff.setDate(cutoff.getDate() - days + 1);
  const summary = historySummary(rows.filter(r => Date.parse(r.ended_at) >= cutoff.getTime()));
  const fmtClock = (min: number | null) => min == null ? '–' : `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  const annotate = async (patch: Partial<Pick<SleepSession, 'tags' | 'morning_feeling'>>) => {
    if (!session || !user || saving) return;
    setSaving(true); setMessage('');
    const { error } = await supabase.from('sleep_sessions').update(patch).eq('id', session.id).eq('user_id', user.id);
    if (error) setMessage('Ändringen kunde inte sparas. Försök igen.');
    else setRows(current => current.map(r => r.id === session.id ? { ...r, ...patch } : r));
    setSaving(false);
  };
  return <main className="mx-auto max-w-lg space-y-6 px-5 pb-10 pt-7">
    <header className="flex items-start justify-between gap-3"><div><p className="mb-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">Vila & återhämtning</p><h1 className="text-3xl font-semibold tracking-tight">Sömn</h1></div><Moon className="size-8 text-primary" /></header>
    <div className="grid grid-cols-2 gap-3">
      <Link to="/app/somn/natt" className="flex min-h-24 flex-col justify-between rounded-3xl bg-[#172f28] p-4 font-semibold text-[#fff8e9] shadow-card"><Moon size={22} aria-hidden />Starta nattläge</Link>
      <Link to="/app/larm" className="flex min-h-24 flex-col justify-between rounded-3xl bg-card p-4 font-semibold shadow-card"><AlarmClock size={22} className="text-brand" aria-hidden />Väckarklocka</Link>
    </div>
    {loading && <p role="status" className="text-sm text-muted-foreground">Hämtar dina nätter…</p>}
    {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
    {draft && <div className="space-y-3 rounded-2xl border p-4 text-sm"><p>{draft.completed ? 'En natt väntar på att sparas på servern.' : 'En pågående eller avbruten natt finns på enheten.'}</p>{draft.completed ? <Button disabled={saving} onClick={async () => { setSaving(true); try { await saveDraft(draft); clearDraft(draft.userId); setRows(await loadSessions(draft.userId)); setMessage('Natten är sparad.'); } catch { setMessage('Kunde inte spara. Natten finns kvar på enheten.'); } finally { setSaving(false); } }}>Försök spara igen</Button> : <Link className="underline" to="/app/somn/natt">Fortsätt eller avsluta natten</Link>}</div>}
    {!session && !loading && <section className="rounded-3xl border p-6"><h2 className="font-semibold">Här börjar din sömnhistorik</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Starta nattläget när du lägger dig. På morgonen ser du din uppskattade sömntid och kan skriva hur du känner dig. Du kan också fylla i sömntimmar manuellt under Livsstil.</p></section>}
    {session && m && <>
      <section className="space-y-5 rounded-3xl border bg-card p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><p className="text-xs text-muted-foreground">{new Date(session.ended_at).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' })}</p><h2 className="mt-1 text-xl font-semibold">Natten i korthet</h2>{!session.completed && <p className="mt-1 text-xs text-muted-foreground">Pågående eller avbruten natt</p>}</div><div className="text-right"><p className="text-3xl font-semibold tabular-nums">{session.quality ?? '–'}<span className="text-sm font-normal text-muted-foreground"> / 100</span></p><p className="text-xs text-muted-foreground">Uppskattad kvalitet</p></div></div>
        <NightChart session={session} />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5">{[
          ['Sömntid', durationText(m.sleep)], ['Tid i säng', durationText(m.bed)], ['Insomning', m.latency == null ? 'Okänd' : durationText(m.latency)],
          ['Sömneffektivitet', `${Math.round(m.efficiency)} %`], ['Uppvaknanden', String(m.awakenings)], ['Uppmätt tid', `${Math.round(m.coverage * 100)} %`],
        ].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd></div>)}</dl>
        <details className="text-xs leading-relaxed text-muted-foreground"><summary className="min-h-8 cursor-pointer font-medium">Hur räknas kvaliteten?</summary><p>Upp till 60 av 100 baseras på sömntid jämfört med 8 timmar, upp till 40 på andelen tid i säng som uppskattas vara sömn. Varje uppskattat uppvaknande drar av 2, högst 20. Detta är en förenklad sammanfattning, inget medicinskt mått eller personligt sömnbehov. Kvalitet visas inte när mindre än 80 % av natten har mätdata eller natten är kortare än 20 minuter. Insomning och uppvaknanden kan vara ofullständiga vid luckor.</p></details>
      </section>
      <section className="space-y-4 rounded-3xl border p-5"><h2 className="font-semibold">Hur känns morgonen?</h2><div className="grid grid-cols-3 gap-2">{([['tired', 'Trött'], ['okay', 'Okej'], ['rested', 'Utvilad']] as const).map(([v, label]) => <Button key={v} variant={session.morning_feeling === v ? 'default' : 'outline'} aria-pressed={session.morning_feeling === v} disabled={saving || !session.completed || draft?.id === session.id} onClick={() => annotate({ morning_feeling: v })}>{label}</Button>)}</div><h3 className="text-sm font-medium">Vad fanns med under dagen?</h3><div className="flex flex-wrap gap-2">{TAGS.map(tag => <button key={tag} disabled={saving || !session.completed || draft?.id === session.id} aria-pressed={session.tags.includes(tag)} onClick={() => annotate({ tags: session.tags.includes(tag) ? session.tags.filter(t => t !== tag) : [...session.tags, tag] })} className={`min-h-11 rounded-full border px-4 text-sm ${session.tags.includes(tag) ? 'bg-primary text-primary-foreground' : 'bg-background'}`}>{tag}</button>)}</div></section>
    </>}
    <section className="space-y-4 rounded-3xl border p-5"><div className="flex items-center justify-between"><h2 className="font-semibold">Över tid</h2><div className="flex gap-1">{[7, 30].map(n => <Button key={n} size="sm" variant={days === n ? 'default' : 'ghost'} aria-pressed={days === n} onClick={() => setDays(n)}>{n === 7 ? 'Vecka' : '30 dagar'}</Button>)}</div></div><p className="text-xs text-muted-foreground">{summary.count} avslutade nätter med minst 80 % mätdata</p><dl className="grid grid-cols-3 gap-2 text-sm">{[['Sömntid', summary.sleep == null ? '–' : durationText(summary.sleep)], ['Läggtid', fmtClock(summary.bedtime)], ['Vakentid', fmtClock(summary.wake)]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">Snitt {label.toLowerCase()}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}</dl>
      <div className="border-t pt-4"><h3 className="text-sm font-medium">Möjliga samband</h3>{summary.associations.length ? summary.associations.map(a => <p key={a.tag} className="mt-2 text-xs leading-relaxed text-muted-foreground">Med taggen {a.tag.toLowerCase()} var din uppmätta sömntid i snitt {Math.abs(a.delta)} minuter {a.delta >= 0 ? 'längre' : 'kortare'} ({a.yes} nätter med, {a.no} utan). Det är ett möjligt mönster och visar inte vad som orsakat skillnaden.</p>) : <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Samband visas först när en tagg har minst fem olika dagar med och fem utan taggen inom perioden. Andra faktorer kan också påverka sömnen.</p>}</div>
    </section>
    {rows.length > 0 && <section><h2 className="mb-3 font-semibold">Tidigare nätter</h2><div className="divide-y rounded-2xl border">{rows.map(r => <button key={r.id} onClick={() => { setSelected(r.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }} aria-pressed={session?.id === r.id} className="flex min-h-16 w-full items-center justify-between px-4 py-3 text-left text-sm"><span>{new Date(r.ended_at).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' })}<span className="mt-1 block text-xs text-muted-foreground">{clockText(r.started_at)}–{clockText(r.ended_at)}{!r.completed && ' · Avbruten'}</span></span><span className="font-medium">{durationText(r.sleep_min)}</span></button>)}</div></section>}
    <p className="text-xs leading-relaxed text-muted-foreground">Telefonen kan inte säkert avgöra om du sover eller vilken sömnfas du är i. Madrass, placering och en sängpartner kan påverka resultatet.</p>
  </main>;
}
