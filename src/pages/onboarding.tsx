import { DietPicker } from '@/components/diet/diet-picker';
import { DEFAULT_DIET, effectiveDiet, validFastingDays, type DietSettings, type SafetyFlags, type DietProfile } from '@/lib/diet';
import { ageBlockReason, goalPolicy, GOAL_BLOCK_TEXT, positiveNumber } from '@/lib/safety';
import { toLocalDate } from '@/lib/dates';
import { STARTER_KEY } from '@/lib/starter-program';

import { useEffect, useState } from 'react';
import { useRouter } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { computeGoals, saveGoals } from '@/lib/goals';
import type { Sex, ActivityLevel, WeightLossPace } from '@/lib/types';
import {
  ChevronLeft,
  ChevronRight,
  User,
  Ruler,
  Target,
  HeartPulse,
  Apple,
  Loader2,
  Leaf,
} from 'lucide-react';
import { toast } from 'sonner';

export const dynamic = 'force-dynamic';

const STEPS = ['Om dig', 'Mål', 'Aktivitet', 'Kost', 'Upplägg'] as const;

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; desc: string }[] = [
  { value: 'sedentary', label: 'Stillasittande', desc: 'Lite eller ingen träning' },
  { value: 'light', label: 'Lätt aktiv', desc: 'Tränar 1–3 dagar/vecka' },
  { value: 'moderate', label: 'Måttligt aktiv', desc: 'Tränar 3–5 dagar/vecka' },
  { value: 'active', label: 'Aktiv', desc: 'Tränar 6–7 dagar/vecka' },
  { value: 'very_active', label: 'Mycket aktiv', desc: 'Tränar 2 gånger/dag' },
];

const PACE_OPTIONS: { value: WeightLossPace; label: string; desc: string }[] = [
  { value: 'slow', label: 'Långsamt', desc: '~0,25 kg/vecka' },
  { value: 'moderate', label: 'Måttligt', desc: '~0,5 kg/vecka' },
  { value: 'fast', label: 'Snabbt', desc: '~0,75 kg/vecka' },
];

const DIET_OPTIONS = [
  'Vegetariskt',
  'Veganskt',
  'Pescetariskt',
  'Flexitariskt',
  'Lågkolhydrat',
  'Högprotein',
  'Medelhavs',
  'Ingen särskild',
];

const ALLERGY_OPTIONS = [
  'Gluten',
  'Laktos',
  'Mjölkprotein',
  'Ägg',
  'Jordnötter',
  'Trädgårdsnötter',
  'Soja',
  'Skaldjur',
  'Fisk',
  'Sesam',
  'Senap',
];

export default function OnboardingPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  // A finished profile never needs the introduction again, e.g. after signing in on a new device.
  useEffect(() => {
    if (!authLoading && profile?.onboarding_completed) router.replace('/app');
  }, [authLoading, profile, router]);
  const [diet, setDiet] = useState<DietSettings>(DEFAULT_DIET);
  const [nutritionSafety, setNutritionSafety] = useState<SafetyFlags | null>(null);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [sex, setSex] = useState<Sex>('male');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [currentWeight, setCurrentWeight] = useState('');
  const [targetWeight, setTargetWeight] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [pace, setPace] = useState<WeightLossPace>('moderate');
  const [dietPrefs, setDietPrefs] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [dislikedFoods, setDislikedFoods] = useState('');
  const [startMovement, setStartMovement] = useState(false);

  const progress = ((step + 1) / STEPS.length) * 100;

  const toggleArrayItem = (arr: string[], item: string): string[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const today = new Date();
  const ageReason = ageBlockReason(dateOfBirth, today);
  const goalInput = { sex, dateOfBirth, heightCm: Number(heightCm), weightKg: Number(currentWeight), activityLevel, pace };
  const targetWeightKg = targetWeight ? Number(targetWeight) : null;
  const policyInput = { ...goalInput, today, activity: activityLevel };
  const canSetWeightGoal = goalPolicy(policyInput).allowed;
  const policy = goalPolicy({ ...policyInput, targetWeightKg });
  const displayedReason = step === 0 ? ageReason : policy.reason;
  const validProfile = firstName.trim() && ageReason !== 'birth_date'
    && positiveNumber(goalInput.heightCm) && positiveNumber(goalInput.weightKg);

  const dietProfile = { date_of_birth: dateOfBirth, points_paused: !policy.allowed, nutrition_safety: nutritionSafety } as DietProfile;
  const safeDiet = effectiveDiet(diet, dietProfile);
  const validDiet = safeDiet.fasting_mode !== '5:2' || validFastingDays(safeDiet.fasting_days);

  const canProceed = () => {
    if (step === 0) return firstName.trim() && ageReason !== 'birth_date';
    if (step === 1 || step === 3) return validProfile;
    if (step === 2) return activityLevel && pace;
    return validDiet && !!safeDiet.fasting_window_start;
  };

  const handleComplete = async () => {
    if (!user || !validProfile || !validDiet) return;
    setLoading(true);

    try {
      const goals = computeGoals({ ...goalInput, targetWeightKg }, today);

      if (startMovement) {
        const { error } = await supabase.from('training_programs').upsert(
          { user_id: user.id, program_key: STARTER_KEY, next_day: 0 },
          { onConflict: 'user_id', ignoreDuplicates: true },
        );
        if (error) throw error;
      }

      const { error: profileError } = await supabase.from('profiles').upsert({
        id: user.id,
        first_name: firstName,
        sex,
        date_of_birth: dateOfBirth,
        height_cm: goalInput.heightCm,
        current_weight_kg: goalInput.weightKg,
        target_weight_kg: policy.allowed ? targetWeightKg : null,
        points_paused: !goals,
        pause_reason: goals ? null : ageReason ? 'age' : 'user',
        waist_cm: waistCm ? parseFloat(waistCm) : null,
        activity_level: activityLevel,
        weight_loss_pace: pace,
        dietary_preferences: dietPrefs,
        allergies,
        disliked_foods: dislikedFoods
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        nutrition_safety: nutritionSafety,
        onboarding_completed: true,
      });

      if (profileError) throw profileError;

      if (goals) {
        await saveGoals(user.id, goals);
        const { error: dietError } = await supabase.from('user_goals').update(safeDiet).eq('user_id', user.id).select('id').single();
        if (dietError) throw dietError;
      }

      await refreshProfile();
      toast.success('Välkommen till Viktio, ' + firstName + '.');
      router.replace('/app');
    } catch (err) {
      toast.error('Något gick fel. Försök igen.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-lg flex-col px-4 py-8 sm:px-6">
        {/* Header */}
        <div className="flex items-center gap-2 mb-6">
          <div className="grid size-10 place-items-center rounded-xl bg-surface text-brand shadow-card">
            <Leaf className="size-5" aria-hidden />
          </div>
          <span className="text-xl font-bold">Viktio</span>
        </div>

        {/* Progress */}
        <div className="mb-6">
          <div className="flex justify-between mb-2">
            <span className="text-sm font-medium text-muted-foreground">
              Steg {step + 1} av {STEPS.length}
            </span>
            <span className="text-sm font-medium text-foreground">{STEPS[step]}</span>
          </div>
          <Progress value={progress} aria-label="Steg i introduktionen" className="h-1" />
        </div>

        {/* Step content */}
        <div className="rounded-3xl bg-card p-4 text-card-foreground shadow-card animate-fade-in sm:p-6">
          {displayedReason && (
            <p className="mb-4 text-sm text-muted-foreground">{GOAL_BLOCK_TEXT[displayedReason]} {displayedReason === 'target_weight' && 'Du kan fortsätta i poängfritt läge utan att spara målvikten.'}</p>
          )}
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-2 text-2xl font-semibold tracking-tight">Berätta om dig</h2>
                <p className="text-muted-foreground text-sm">Vi behöver lite grundinfo för att kunna hjälpa dig.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="firstName">Förnamn</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Oscar"
                  className="h-12 rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label>Kön</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(['male', 'female', 'other'] as Sex[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSex(s)}
                      aria-pressed={sex === s}
                      className={`h-12 rounded-xl border font-medium transition-colors ${
                        sex === s
                          ? 'border-current bg-brand-soft text-foreground'
                          : 'border-border bg-card text-foreground'
                      }`}
                    >
                      {s === 'male' ? 'Man' : s === 'female' ? 'Kvinna' : 'Annat'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="dob">Födelsedatum</Label>
                <Input
                  id="dob"
                  type="date"
                  required
                  max={toLocalDate(today)}
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="h-12 rounded-xl"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-2 text-2xl font-semibold tracking-tight">Din längd och vikt</h2>
                <p className="text-muted-foreground text-sm">Används för att beräkna dina mål.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="height">Längd (cm)</Label>
                <Input
                  id="height"
                  type="number"
                  inputMode="decimal"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="180"
                  className="h-12 rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="currentWeight">Nuvarande vikt (kg)</Label>
                <Input
                  id="currentWeight"
                  type="number"
                  inputMode="decimal"
                  value={currentWeight}
                  onChange={(e) => setCurrentWeight(e.target.value)}
                  placeholder="104,2"
                  className="h-12 rounded-xl"
                />
              </div>
              {canSetWeightGoal && <div className="space-y-2">
                <Label htmlFor="targetWeight">Målvikt (kg)</Label>
                <Input
                  id="targetWeight"
                  type="number"
                  inputMode="decimal"
                  value={targetWeight}
                  onChange={(e) => setTargetWeight(e.target.value)}
                  placeholder="85"
                  className="h-12 rounded-xl"
                />
              </div>}
              <div className="space-y-2">
                <Label htmlFor="waist">Midja (cm) – frivilligt</Label>
                <Input
                  id="waist"
                  type="number"
                  inputMode="decimal"
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  placeholder="Valfritt"
                  className="h-12 rounded-xl"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-2 text-2xl font-semibold tracking-tight">Aktivitet och tempo</h2>
                <p className="text-muted-foreground text-sm">Hur aktiv är du i vardagen?</p>
              </div>
              <div className="space-y-2">
                <Label>Aktivitetsnivå</Label>
                <div className="space-y-2">
                  {ACTIVITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setActivityLevel(opt.value)}
                      aria-pressed={activityLevel === opt.value}
                      className={`w-full text-left p-4 rounded-xl border transition-colors ${
                        activityLevel === opt.value
                          ? 'border-current bg-brand-soft text-foreground'
                          : 'border-border bg-card'
                      }`}
                    >
                      <div className="font-semibold">{opt.label}</div>
                      <div className="text-sm text-muted-foreground">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
              {policy.allowed && <div className="space-y-2">
                <Label>Tempo för viktnedgång</Label>
                <div className="grid grid-cols-3 gap-2">
                  {PACE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPace(opt.value)}
                      aria-pressed={pace === opt.value}
                      className={`p-3 rounded-xl border text-center transition-colors ${
                        pace === opt.value
                          ? 'border-current bg-brand-soft text-foreground'
                          : 'border-border bg-card'
                      }`}
                    >
                      <div className="font-semibold text-sm">{opt.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>}
              <label className="flex items-start gap-3 rounded-xl border bg-card p-4">
                <input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={startMovement}
                  onChange={(event) => setStartMovement(event.target.checked)} />
                <span>
                  <span className="block font-medium">Vill du ha hjälp att komma igång med rörelse?</span>
                  <span className="text-sm text-muted-foreground">Välj det frivilliga programmet Kom igång. Du kan också starta det senare under Träning.</span>
                </span>
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-2 text-2xl font-semibold tracking-tight">Kostpreferenser</h2>
                <p className="text-muted-foreground text-sm">Hjälper oss att ge bättre rekommendationer.</p>
              </div>
              <div className="space-y-2">
                <Label>Kosttyp</Label>
                <div className="flex flex-wrap gap-2">
                  {DIET_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDietPrefs((prev) => toggleArrayItem(prev, d))}
                      aria-pressed={dietPrefs.includes(d)}
                      className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
                        dietPrefs.includes(d)
                          ? 'border-current bg-brand-soft text-foreground'
                          : 'border-border bg-card'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Allergier och intoleranser</Label>
                <div className="flex flex-wrap gap-2">
                  {ALLERGY_OPTIONS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAllergies((prev) => toggleArrayItem(prev, a))}
                      aria-pressed={allergies.includes(a)}
                      className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
                        allergies.includes(a)
                          ? 'border-current bg-brand-soft text-foreground'
                          : 'border-border bg-card'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="disliked">Mat du inte gillar (kommaseparerad)</Label>
                <Input
                  id="disliked"
                  value={dislikedFoods}
                  onChange={(e) => setDislikedFoods(e.target.value)}
                  placeholder="lever, ansjovis, koriander"
                  className="h-12 rounded-xl"
                />
              </div>
            </div>
          )}
          {step === 4 && (
            <div className="space-y-5">
              <h2 className="text-2xl font-semibold">Ditt upplägg · frivilligt</h2>
              {policy.allowed ? (
                <>
                  <p className="text-sm text-muted-foreground">Poäng är förvalt. Fortsätt med det eller välj ett annat upplägg. Du kan ändra senare i profilen.</p>
                  <DietPicker value={safeDiet} onChange={setDiet} profile={dietProfile} onSafetyChange={(flags) => {
                    setNutritionSafety(flags);
                    setDiet(effectiveDiet(diet, { ...dietProfile, nutrition_safety: flags }));
                  }} />
                  {!validDiet && <p role="alert" className="text-sm">Välj två dagar som inte följer på varandra.</p>}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Dina automatiska mål är pausade. Du kan fortsätta med matdagboken utan att räkna. Kostupplägg kan väljas senare från profilen när mål är tillgängliga.</p>
              )}
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="flex gap-3 pt-6">
          {step > 0 && (
            <Button
              variant="outline"
              onClick={() => setStep((s) => s - 1)}
              aria-label="Föregående steg"
              className="h-12 rounded-xl px-4"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button
              onClick={() => setStep((s) => s + 1)}
              disabled={!canProceed()}
              className="h-12 rounded-xl flex-1 text-base font-semibold"
            >
              Fortsätt <ChevronRight className="h-5 w-5 ml-1" />
            </Button>
          ) : (
            <Button
              onClick={handleComplete}
              disabled={loading || !canProceed()}
              className="h-12 rounded-xl flex-1 text-base font-semibold"
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Kom igång'}
            </Button>
          )}
        </div>

        <p className="text-xs text-muted-foreground text-center mt-4 max-w-xs mx-auto">
          All information är uppskattningar och ersätter inte medicinsk rådgivning.
        </p>
      </div>
    </div>
  );
}
