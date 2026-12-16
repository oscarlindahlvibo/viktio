import { MovementWeekCard } from '@/components/training/movement-week-card';
import { usePointsPause } from '@/components/safety/use-points-pause';

import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase/client';
import { updateWeightAndGoals } from '@/lib/goals';
import { useAuth } from '@/components/providers/auth-provider';
import type { WeightEntry, Profile, UserGoal } from '@/lib/types';
import { Award, Check, Plus, Scale, Target, TrendingDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid,
  BarChart, Bar,
} from 'recharts';
import { calculateBMI, bmiCategory } from '@/lib/health';
import { toLocalDate } from '@/lib/dates';

export default function DevelopmentPage() {
  const { user, profile, refreshProfile } = useAuth();
  const { pointsPaused, ageReason } = usePointsPause();
  const [weightEntries, setWeightEntries] = useState<WeightEntry[]>([]);
  const [goal, setGoal] = useState<UserGoal | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [tab, setTab] = useState<'weight' | 'progress'>('weight');

  // Add weight form
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [note, setNote] = useState('');

  const loadWeightEntries = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('weight_entries')
      .select('*')
      .eq('user_id', user.id)
      .order('logged_at', { ascending: true });
    setWeightEntries((data as WeightEntry[]) || []);

    const { data: g } = await supabase
      .from('user_goals')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    setGoal(g as UserGoal);
    setLoading(false);
  };

  useEffect(() => {
    loadWeightEntries();
  }, [user]);

  const handleAddWeight = async () => {
    if (!user || !weight) return;
    const { error } = await supabase.from('weight_entries').insert({
      user_id: user.id,
      weight_kg: parseFloat(weight),
      waist_cm: waist ? parseFloat(waist) : null,
      note: note || null,
      logged_at: new Date().toISOString(),
    });

    if (error) {
      toast.error('Kunde inte spara');
    } else {
      // A new weight changes the calorie target, so the points budget follows it.
      await updateWeightAndGoals(user.id, parseFloat(weight)).catch(() => undefined);
      await refreshProfile();
      toast.success('Vikten är sparad.');
      setShowAdd(false);
      setWeight('');
      setWaist('');
      setNote('');
      loadWeightEntries();
    }
  };

  const handleDeleteWeight = async (id: string) => {
    await supabase.from('weight_entries').delete().eq('id', id);
    loadWeightEntries();
    toast.success('Borttagen');
  };

  const chartData = useMemo(() => {
    return weightEntries.map((e) => ({
      date: new Date(e.logged_at).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' }),
      weight: parseFloat(e.weight_kg.toFixed(1)),
    }));
  }, [weightEntries]);

  const currentWeight = weightEntries.length > 0
    ? parseFloat(weightEntries[weightEntries.length - 1].weight_kg.toFixed(1))
    : profile?.current_weight_kg || 0;
  const startWeight = weightEntries.length > 0
    ? parseFloat(weightEntries[0].weight_kg.toFixed(1))
    : profile?.current_weight_kg || 0;
  const targetWeight = profile?.target_weight_kg || 0;
  const showGoal = !pointsPaused && targetWeight > 0;
  const totalLost = Math.round((startWeight - currentWeight) * 10) / 10;
  const toGoal = Math.round((currentWeight - targetWeight) * 10) / 10;
  const bmi = profile ? calculateBMI(currentWeight, profile.height_cm || 0) : 0;
  const bmiCat = bmiCategory(bmi);

  const milestones = [
    { label: '-5 kg', achieved: totalLost >= 5 },
    { label: '-10 kg', achieved: totalLost >= 10 },
    { label: '5% av kroppsvikt', achieved: totalLost >= startWeight * 0.05 },
    { label: '10% av kroppsvikt', achieved: totalLost >= startWeight * 0.1 },
    ...(showGoal ? [{ label: 'Målvikt', achieved: currentWeight <= targetWeight }] : []),
  ];

  // Weekly report data
  const weeklyReport = useMemo(() => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const startDate = toLocalDate(sevenDaysAgo);
    return {
      startDate,
      weightChange: weightEntries.length >= 2
        ? Math.round((currentWeight - (weightEntries[Math.max(0, weightEntries.length - 8)]?.weight_kg || currentWeight)) * 10) / 10
        : 0,
    };
  }, [weightEntries, currentWeight]);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen text-muted-foreground">Laddar...</div>;
  }

  return (
    <div className="mx-auto min-h-screen max-w-xl px-4 pb-8 pt-8">
      <h1 className="mb-6 text-[2rem] font-semibold leading-tight tracking-tight">Utveckling</h1>

      {/* Tabs */}
      <nav aria-label="Utvecklingsvyer" className="mb-6 flex gap-1 rounded-2xl bg-muted p-1">
        <button
          onClick={() => setTab('weight')}
          aria-pressed={tab === 'weight'}
          className={`min-h-11 flex-1 rounded-xl text-sm ${tab === 'weight' ? 'bg-card font-semibold text-brand shadow-card' : 'font-medium text-muted-foreground'}`}
        >
          Vikt
        </button>
        <button
          onClick={() => setTab('progress')}
          aria-pressed={tab === 'progress'}
          className={`min-h-11 flex-1 rounded-xl text-sm ${tab === 'progress' ? 'bg-card font-semibold text-brand shadow-card' : 'font-medium text-muted-foreground'}`}
        >
          Veckorapport
        </button>
      </nav>

      {tab === 'weight' && (
        <>
          {/* Weight summary cards */}
          <div className={`mb-6 grid ${showGoal ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}>
            <div className="rounded-3xl bg-card text-card-foreground shadow-card p-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">Startvikt</p>
              <p className="text-2xl font-light tabular-nums tracking-tight sm:text-3xl">{startWeight}</p>
              <p className="text-xs text-muted-foreground">kg</p>
            </div>
            <div className="rounded-3xl bg-surface p-3 text-center text-foreground shadow-card">
              <p className="text-xs text-muted-foreground mb-1">Idag</p>
              <p className="text-2xl font-light tabular-nums tracking-tight sm:text-3xl">{currentWeight}</p>
              <p className="text-xs text-muted-foreground">kg</p>
            </div>
            {showGoal && <div className="rounded-3xl bg-card text-card-foreground shadow-card p-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">Målvikt</p>
              <p className="text-2xl font-light tabular-nums tracking-tight sm:text-3xl">{targetWeight}</p>
              <p className="text-xs text-muted-foreground">kg</p>
            </div>}
          </div>

          {showGoal && (
            <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4 mb-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium flex items-center gap-1">
                  <TrendingDown className="size-4 text-muted-foreground" aria-hidden />
                  {totalLost > 0 ? `−${totalLost} kg` : `${totalLost} kg`}
                </span>
                <span className="text-sm text-muted-foreground">
                  {toGoal > 0 ? `${toGoal} kg kvar` : 'Mål uppnått'}
                </span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-muted text-brand">
                <div
                  className="h-full rounded-full bg-current transition-all duration-700"
                  style={{
                    width: `${Math.min((totalLost / Math.max(startWeight - targetWeight, 0.1)) * 100, 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Chart */}
          {chartData.length > 1 && (
            <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4 mb-4">
              <h2 className="mb-4 text-lg font-semibold">Viktkurva</h2>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData} accessibilityLayer margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} tickMargin={8} />
                  <YAxis width={36} domain={['auto', 'auto']} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={false}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      color: 'hsl(var(--card-foreground))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    name="Vikt"
                    stroke="hsl(var(--brand, var(--primary)))"
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--brand, var(--primary)))', r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* BMI */}
          {!ageReason && bmi > 0 && (
            <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4 mb-4">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">BMI</span>
                <span className="text-sm font-medium tabular-nums">{bmi} – {bmiCat.label}</span>
              </div>
            </div>
          )}

          {!pointsPaused && (
            <div className="mb-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <Award className="h-4 w-4 text-muted-foreground" />
                Milstolpar
              </h3>
              <ul className="divide-y divide-border rounded-3xl bg-card px-4 text-card-foreground shadow-card">
                {milestones.map((m) => (
                  <li key={m.label} className="flex min-h-11 items-center gap-3 py-2 text-sm">
                    <span className="grid size-5 shrink-0 place-items-center" aria-hidden>
                      {m.achieved ? <Check className="size-4 text-brand" /> : <span className="size-3 rounded-full border border-current text-muted-foreground" />}
                    </span>
                    <span>{m.label} <span className="sr-only">{m.achieved ? 'Uppnått' : 'Inte uppnått'}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Button onClick={() => setShowAdd(true)} className="mb-4 min-h-11 gap-2">
            <Plus className="size-4" aria-hidden />
            Logga vikt
          </Button>

          {/* Recent entries */}
          <div className="space-y-2">
            {weightEntries.slice(-5).reverse().map((e) => (
              <div key={e.id} className="flex items-center justify-between p-3 rounded-[20px] bg-card text-card-foreground shadow-card">
                <div>
                  <p className="font-semibold text-sm">{e.weight_kg} kg</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(e.logged_at).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' })}
                    {e.waist_cm && ` • midja ${e.waist_cm} cm`}
                  </p>
                  {e.note && <p className="text-xs text-muted-foreground mt-1">{e.note}</p>}
                </div>
                <button
                  onClick={() => handleDeleteWeight(e.id)}
                  aria-label={`Ta bort viktregistreringen för ${new Date(e.logged_at).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' })}`}
                  className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:text-destructive"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Add weight sheet */}
          {showAdd && (
            <div className="fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm flex items-end justify-center animate-fade-in">
              <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card p-6 pb-28 text-card-foreground shadow-card animate-slide-up">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold">Logga vikt</h2>
                  <button onClick={() => setShowAdd(false)} aria-label="Stäng" className="grid size-11 place-items-center rounded-xl hover:bg-muted">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium">Vikt (kg)</label>
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      placeholder="t.ex. 97,4"
                      className="h-12 rounded-xl"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Midja (cm) – frivilligt</label>
                    <Input
                      type="number"
                      value={waist}
                      onChange={(e) => setWaist(e.target.value)}
                      placeholder="Valfritt"
                      className="h-12 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Anteckning – frivilligt</label>
                    <Input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Valfritt"
                      className="h-12 rounded-xl"
                    />
                  </div>
                  <Button onClick={handleAddWeight} className="w-full h-12 rounded-xl">
                    Spara
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'progress' && (
        <WeeklyReport
          userId={user?.id || ''}
          goal={goal}
          pointsPaused={pointsPaused}
          weeklyWeightChange={weeklyReport.weightChange}
        />
      )}
    </div>
  );
}

function WeeklyReport({ userId, goal, weeklyWeightChange, pointsPaused }: { userId: string; goal: UserGoal | null; weeklyWeightChange: number; pointsPaused: boolean }) {
  const [report, setReport] = useState<{
    avgPoints: number;
    daysInTarget: number;
    avgProtein: number;
  } | null>(null);
  const [chartData, setChartData] = useState<{ day: string; points: number }[]>([]);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const startDate = toLocalDate(sevenDaysAgo);

      const { data: logs } = await supabase
        .from('food_log')
        .select('points, protein_g, logged_at')
        .eq('user_id', userId)
        .gte('logged_at', startDate);

      if (!logs) return;

      // Group by day
      const byDay: Record<string, { points: number; protein: number }> = {};
      const dayLabels: string[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = toLocalDate(d);
        const label = d.toLocaleDateString('sv-SE', { weekday: 'short' });
        dayLabels.push(label);
        byDay[key] = { points: 0, protein: 0 };
      }

      logs.forEach((log: { points: number; protein_g: number; logged_at: string }) => {
        if (byDay[log.logged_at]) {
          byDay[log.logged_at].points += log.points;
          byDay[log.logged_at].protein += log.protein_g;
        }
      });

      const dailyBudget = goal?.daily_points_budget || 30;
      const daysInTarget = Object.values(byDay).filter((d) => d.points <= dailyBudget).length;
      const avgPoints = Object.values(byDay).reduce((sum, d) => sum + d.points, 0) / 7;
      const avgProtein = Object.values(byDay).reduce((sum, d) => sum + d.protein, 0) / 7;

      setReport({
        avgPoints: Math.round(avgPoints * 10) / 10,
        daysInTarget,
        avgProtein: Math.round(avgProtein),
      });

      const chartArr = Object.entries(byDay).map(([key, val], idx) => ({
        day: dayLabels[idx],
        points: Math.round(val.points * 10) / 10,
      }));
      setChartData(chartArr);
    })();
  }, [userId, goal]);

  if (!report) {
    return <div className="text-center py-8 text-muted-foreground">Laddar rapport...</div>;
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Veckorapport</h2>

      {/* Key stats */}
      <div className="grid grid-cols-2 gap-3">
        {!pointsPaused && <>
        <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4">
          <p className="text-xs text-muted-foreground mb-1">Snitt poäng/dag</p>
          <p className="text-3xl font-light tabular-nums tracking-tight">{report.avgPoints}</p>
        </div>
        <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4">
          <p className="text-xs text-muted-foreground mb-1">Dagar inom budget</p>
          <p className="text-3xl font-light tabular-nums tracking-tight">{report.daysInTarget}/7</p>
        </div>
        </>}
        <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4">
          <p className="text-xs text-muted-foreground mb-1">Snitt protein/dag</p>
          <p className="text-3xl font-light tabular-nums tracking-tight">{report.avgProtein} <span className="text-sm font-normal text-muted-foreground">g</span></p>
        </div>
      </div>

      <MovementWeekCard />

      {/* Weight change */}
      <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4">
        <div className="flex items-center gap-2">
          <Scale className="h-5 w-5 text-muted-foreground" />
          <span className="text-sm font-medium">Viktändring denna vecka</span>
        </div>
        <p className="mt-1 text-3xl font-light tabular-nums tracking-tight">
          {weeklyWeightChange > 0 ? '+' : ''}{weeklyWeightChange} kg
        </p>
      </div>

      {/* Points chart */}
      {!pointsPaused && chartData.length > 0 && (
        <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4">
          <h3 className="text-sm font-semibold mb-3">Poäng per dag</h3>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={chartData} accessibilityLayer margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="day" tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} tickMargin={8} />
              <YAxis width={32} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={false}
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  color: 'hsl(var(--card-foreground))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar name="Poäng" dataKey="points" fill="hsl(var(--brand, var(--primary)))" maxBarSize={24} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Insights */}
      {!pointsPaused && <div className="rounded-3xl bg-surface p-4 text-foreground shadow-card">
        <h3 className="mb-2 font-semibold">Insikter</h3>
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Du låg inom din poängbudget {report.daysInTarget} av 7 dagar.
          </p>
          {report.avgProtein < (goal?.protein_target_g || 100) && (
            <p className="text-sm text-muted-foreground">
              Ditt proteinsnitt ({report.avgProtein}g) ligger under ditt mål ({Math.round(goal?.protein_target_g || 0)}g). Försök lägga till mer protein i frukosten.
            </p>
          )}
        </div>
      </div>}
    </div>
  );
}
