import { Link } from '@/lib/navigation';
import { usePointsPause } from '@/components/safety/use-points-pause';
import { PointsPauseControl } from '@/components/safety/points-pause-control';
import { ageBlockReason, goalPolicy, GOAL_BLOCK_TEXT, positiveNumber } from '@/lib/safety';
import { toLocalDate } from '@/lib/dates';

import { useState, useEffect } from 'react';
import { useRouter } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import {
  calculateBMI,
  bmiCategory,
} from '@/lib/health';
import { computeGoals, saveGoals } from '@/lib/goals';
import type { Sex, ActivityLevel, WeightLossPace } from '@/lib/types';
import { ChevronLeft, Loader2, User, Target, Activity, Leaf } from 'lucide-react';
import { toast } from 'sonner';
import { AccountSettings } from '@/components/account-settings';
import { ReminderSettings } from '@/components/reminder-settings';
import { HealthSettings } from '@/components/health-settings';

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string }[] = [
  { value: 'sedentary', label: 'Stillasittande' },
  { value: 'light', label: 'Lätt aktiv' },
  { value: 'moderate', label: 'Måttligt aktiv' },
  { value: 'active', label: 'Aktiv' },
  { value: 'very_active', label: 'Mycket aktiv' },
];

const PACE_OPTIONS: { value: WeightLossPace; label: string }[] = [
  { value: 'slow', label: 'Långsamt' },
  { value: 'moderate', label: 'Måttligt' },
  { value: 'fast', label: 'Snabbt' },
];

export default function ProfilePage() {
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const pause = usePointsPause();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [sex, setSex] = useState<Sex>('male');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [currentWeight, setCurrentWeight] = useState('');
  const [targetWeight, setTargetWeight] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [pace, setPace] = useState<WeightLossPace>('moderate');

  useEffect(() => {
    if (profile) {
      setFirstName(profile.first_name || '');
      setSex(profile.sex || 'male');
      setDateOfBirth(profile.date_of_birth || '');
      setHeightCm(profile.height_cm?.toString() || '');
      setCurrentWeight(profile.current_weight_kg?.toString() || '');
      setTargetWeight(profile.target_weight_kg?.toString() || '');
      setWaistCm(profile.waist_cm?.toString() || '');
      setActivityLevel(profile.activity_level || 'moderate');
      setPace(profile.weight_loss_pace || 'moderate');
      setLoading(false);
    }
  }, [profile?.id, profile?.first_name, profile?.sex, profile?.date_of_birth, profile?.height_cm,
    profile?.current_weight_kg, profile?.target_weight_kg, profile?.waist_cm, profile?.activity_level, profile?.weight_loss_pace]);

  const today = new Date();
  const ageReason = ageBlockReason(dateOfBirth, today);
  const goalInput = { sex, dateOfBirth, heightCm: Number(heightCm), weightKg: Number(currentWeight), activityLevel, pace };
  const targetWeightKg = targetWeight ? Number(targetWeight) : null;
  const policyInput = { ...goalInput, today, activity: activityLevel };
  const canSetWeightGoal = goalPolicy(policyInput).allowed;
  const policy = goalPolicy({ ...policyInput, targetWeightKg });
  const validProfile = firstName.trim() && ageReason !== 'birth_date'
    && positiveNumber(goalInput.heightCm) && positiveNumber(goalInput.weightKg);

  const handleSave = async () => {
    if (!profile || !validProfile || pause.saving) return;
    setSaving(true);

    try {
      const goals = computeGoals({ ...goalInput, targetWeightKg }, today);
      // Preserve a manual pause, including one set from another view.
      const safetyPause = !goals ? { points_paused: true, pause_reason: ageReason ? 'age' : 'user' } : {};

      const { error: profileError } = await supabase.from('profiles').update({
        first_name: firstName,
        sex,
        date_of_birth: dateOfBirth,
        height_cm: goalInput.heightCm,
        current_weight_kg: goalInput.weightKg,
        target_weight_kg: policy.allowed ? targetWeightKg : null,
        ...safetyPause,
        waist_cm: waistCm ? parseFloat(waistCm) : null,
        activity_level: activityLevel,
        weight_loss_pace: pace,
      }).eq('id', profile.id);

      if (profileError) throw profileError;

      if (goals) await saveGoals(profile.id, goals);

      await refreshProfile();
      toast.success('Profilen är uppdaterad.');
      router.push('/app');
    } catch (err) {
      toast.error('Kunde inte uppdatera profilen');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const bmi = heightCm && currentWeight
    ? calculateBMI(parseFloat(currentWeight), parseFloat(heightCm))
    : null;
  const bmiInfo = bmi ? bmiCategory(bmi) : null;

  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => router.back()}
          aria-label="Tillbaka"
          className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-muted transition-colors"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="text-[2rem] font-semibold leading-tight tracking-tight">Min profil</h1>
      </div>

      <Link href="/app/upplagg" className="mb-6 flex min-h-14 items-center justify-between rounded-3xl bg-category-nutrition-soft p-4 font-medium text-category-nutrition">Kostupplägg <span aria-hidden="true">→</span></Link>

      {/* Personal info */}
      <Card className="mb-6 rounded-3xl border-0 p-4 shadow-card sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <User className="size-4 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-semibold">Personuppgifter</h2>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="firstName">Förnamn</Label>
            <Input
              id="firstName"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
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
      </Card>

      {/* Body metrics */}
      <Card className="mb-6 rounded-3xl border-0 p-4 shadow-card sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <Target className="size-4 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-semibold">Kropp och mål</h2>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="height">Längd (cm)</Label>
            <Input
              id="height"
              type="number"
              inputMode="decimal"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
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
              className="h-12 rounded-xl"
            />
          </div>

          {!ageReason && bmi !== null && bmiInfo && (
            <div className="p-3 rounded-xl bg-muted">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">BMI</span>
                <span className="text-sm font-medium tabular-nums">
                  {bmi} – {bmiInfo.label}
                </span>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Activity */}
      <Card className="mb-6 rounded-3xl border-0 p-4 shadow-card sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <Activity className="size-4 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-semibold">Aktivitet</h2>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Aktivitetsnivå</Label>
            <div className="space-y-2">
              {ACTIVITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setActivityLevel(opt.value)}
                  aria-pressed={activityLevel === opt.value}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    activityLevel === opt.value
                      ? 'border-current bg-brand-soft text-foreground'
                      : 'border-border bg-card'
                  }`}
                >
                  <span className="font-semibold text-sm">{opt.label}</span>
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
                  <span className="font-semibold text-sm">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>}
        </div>
      </Card>

      {policy.reason && <p className="mb-3 text-sm text-muted-foreground">{GOAL_BLOCK_TEXT[policy.reason]} {policy.reason === 'target_weight' && 'Om du sparar nu pausas poängen och målvikten tas bort.'}</p>}
      {/* Save button */}
      <Button
        onClick={handleSave}
        disabled={saving || pause.saving || !validProfile}
        className="min-h-11"
      >
        {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Spara ändringar'}
      </Button>

      <PointsPauseControl pause={pause} />

      <HealthSettings />
      <Link href="/app/larm" className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline underline-offset-4">Väckarklocka</Link>
      {user && !pause.pointsPaused && <ReminderSettings userId={user.id} pointsPaused={pause.pointsPaused} />}
      <AccountSettings />
    </div>
  );
}
