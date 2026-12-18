import { saveWindowReminder } from '@/lib/diet/reminders';
import { remindersSupported } from '@/lib/reminders';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers/auth-provider';
import { useDiet } from '@/components/diet/use-diet';
import { DietPicker } from '@/components/diet/diet-picker';
import { DietArt } from '@/components/diet/diet-art';
import { Button } from '@/components/ui/button';
import { dailyTargets, DEFAULT_DIET, dietSettings, effectiveDiet, validFastingDays, type DietProfile, type DietSettings, type SafetyFlags } from '@/lib/diet';
import { supabase } from '@/lib/supabase/client';
import { Link } from '@/lib/navigation';

export default function DietPage() {
  const { user, profile, refreshProfile } = useAuth();
  const { goal, loading } = useDiet();
  const [settings, setSettings] = useState<DietSettings>(DEFAULT_DIET);
  const [safety, setSafety] = useState<SafetyFlags | null>(null);
  const [remind, setRemind] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => { if (!loading) setSettings(dietSettings(goal)); }, [goal, loading]);
  useEffect(() => { setSafety((profile as DietProfile | null)?.nutrition_safety ?? null); }, [profile]);
  const draftProfile = profile ? { ...profile, nutrition_safety: safety } : null;
  const safe = effectiveDiet(settings, draftProfile);
  const changeSafety = (flags: SafetyFlags | null) => { setSafety(flags); setSettings(effectiveDiet(settings, profile ? { ...profile, nutrition_safety: flags } : null)); };
  const targets = dailyTargets(goal, safe);
  const valid = safe.fasting_mode !== '5:2' || validFastingDays(safe.fasting_days);
  async function save() {
    if (!user || !goal || !valid || saving) return;
    setSaving(true);
    try {
      const { error: profileError } = await supabase.from('profiles').update({ nutrition_safety: safety }).eq('id', user.id).select('id').single();
      if (profileError) throw profileError;
      const { error } = await supabase.from('user_goals').update(safe).eq('id', goal.id).eq('user_id', user.id).select('id').single();
      if (error) throw error;
      await refreshProfile();
      setConfirmed(true);
      try {
        const scheduled = await saveWindowReminder(safe, remind);
        if (remind && !scheduled) toast.info('Upplägget är sparat. Påminnelsen kunde inte aktiveras; kontrollera notisbehörigheten.');
      } catch { toast.info('Upplägget är sparat, men påminnelsen kunde inte uppdateras.'); }
    } catch { toast.error('Kunde inte spara upplägget. Försök igen.'); }
    finally { setSaving(false); }
  }
  if (loading) return <p role="status" className="p-6">Laddar ditt upplägg…</p>;
  return <div className="mx-auto max-w-xl space-y-6 px-4 py-6">
    <Link href="/app" className="inline-flex min-h-11 items-center text-sm text-brand">Till Idag</Link>
    <header className="relative overflow-hidden rounded-3xl bg-category-nutrition-soft p-5 pr-28 text-category-nutrition"><DietArt kind="balanced" className="pointer-events-none absolute -right-3 top-3 size-28 opacity-95" /><p className="text-xs font-semibold uppercase tracking-widest">Dina matvanor</p><h1 className="mt-2 text-title font-semibold tracking-tight">{confirmed ? 'Ditt upplägg är sparat' : 'Välj upplägg'}</h1><p className="mt-3 text-sm">Ett räknesätt, med fasta om du vill. Du kan byta när som helst. Din matdagbok och historik finns kvar.</p></header>
    {confirmed ? <section className="space-y-4 rounded-3xl bg-card p-5"><h2 className="text-xl font-semibold">Dina dagsmål</h2><p>{safe.tracking_mode === 'points' ? `${targets.points} poäng` : safe.tracking_mode === 'carbs' ? `${targets.carbs} g kolhydrater` : `${targets.kcal ?? '–'} kcal`}</p><p className="text-sm text-muted-foreground">Energi {targets.kcal ?? '–'} kcal · protein {targets.protein ?? '–'} g · kolhydrater {targets.carbs ?? '–'} g · fett {targets.fat ?? '–'} g</p><p>Fasta: {safe.fasting_mode === 'none' ? 'Ingen' : safe.fasting_mode}</p><Link href="/app" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-primary-foreground">Se din dag</Link><Button variant="outline" onClick={() => setConfirmed(false)}>Ändra upplägg</Button></section> : <>
      <DietPicker value={safe} onChange={setSettings} profile={draftProfile} onSafetyChange={changeSafety} />
      {(['16:8', '14:10'].includes(safe.fasting_mode)) && <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={remind} disabled={!remindersSupported()} onChange={(e) => setRemind(e.target.checked)} />Påminn vid nästa start av ätfönstret {remindersSupported() ? '(på den här enheten)' : '(tillgängligt i mobilappen)'}</label>}
      {!valid && <p role="alert" className="text-sm text-muted-foreground">Välj exakt två dagar som inte följer på varandra, även över veckoskiftet.</p>}
      {!goal && <p role="status" className="text-sm text-muted-foreground">Dagsmål saknas eller kunde inte läsas. Kontrollera din profil och prova igen.</p>}
      <Button className="min-h-12 w-full rounded-xl" disabled={!goal || !valid || saving || !safe.fasting_window_start} onClick={save}>{saving ? 'Sparar…' : 'Spara och visa mina mål'}</Button>
    </>}
  </div>;
}
