import { useEffect, useState } from 'react';
import { Clock, Dumbbell, Flame, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { ACTIVITIES, estimateKcal, metFor, NO_ACTIVITY_BONUS, summarizeMovement, type Intensity } from '@/lib/activity';
import { MovementWeekCard } from './movement-week-card';
import type { ActivityLogEntry } from '@/lib/types';
import { toLocalDate } from '@/lib/dates';

const INTENSITY_OPTIONS = [
  { value: 'low', label: 'Låg' },
  { value: 'moderate', label: 'Måttlig' },
  { value: 'high', label: 'Hög' },
] as const;

export function ActivityTab() {
  const { user, profile } = useAuth();
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [activityName, setActivityName] = useState('Promenad');
  const [duration, setDuration] = useState('30');
  const [distance, setDistance] = useState('');
  const [intensity, setIntensity] = useState<Intensity>('moderate');

  const today = toLocalDate();

  const loadActivities = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('activity_log')
      .select('*')
      .eq('user_id', user.id)
      .eq('logged_at', today)
      .order('created_at', { ascending: false });
    setActivities((data as ActivityLogEntry[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadActivities();
  }, [user]);

  const handleAddActivity = async () => {
    const dur = Number(duration);
    if (!user || saving || !Number.isInteger(dur) || dur <= 0) return;
    setSaving(true);
    const kcal = estimateKcal(metFor(activityName), profile?.current_weight_kg ?? 75, dur, intensity);

    const { error } = await supabase.from('activity_log').insert({
      user_id: user.id,
      activity: activityName,
      duration_min: dur,
      distance_km: distance ? parseFloat(distance) : null,
      intensity,
      estimated_kcal: kcal,
      bonus_points: NO_ACTIVITY_BONUS,
      source: 'manual',
      logged_at: today,
    });

    setSaving(false);
    if (error) {
      toast.error('Kunde inte lägga till');
    } else {
      toast.success(`${activityName} sparad`);
      setRevision((value) => value + 1);
      setShowAdd(false);
      setDuration('30');
      setDistance('');
      loadActivities();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('activity_log').delete().eq('id', id);
    if (error) return toast.error('Kunde inte ta bort aktiviteten');
    setRevision((value) => value + 1);
    loadActivities();
    toast.success('Borttagen');
  };

  const { minutes: totalMin, kcal: totalKcal } = summarizeMovement(activities);

  return (
    <>
    <p className="text-sm text-muted-foreground mb-4">
      Rörelse räknas inte om till matpoäng. Den gör nytta ändå: för hjärtat, humöret och sömnen.
    </p>
    <MovementWeekCard editable revision={revision} />
    {/* Summary */}
    {totalMin > 0 && (
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="rounded-2xl bg-card border border-border p-4 text-center">
          <p className="text-xs text-muted-foreground mb-1">Total tid</p>
          <p className="text-2xl font-bold">{totalMin} min</p>
        </div>
        <div className="rounded-2xl bg-card border border-border p-4 text-center">
          <p className="text-xs text-muted-foreground mb-1">Uppskattad energi</p>
          <p className="text-2xl font-bold text-primary">cirka {Math.round(totalKcal)} kcal</p>
        </div>
      </div>
    )}

    <Button
      onClick={() => setShowAdd(true)}
      className="w-full h-12 rounded-xl mb-4"
    >
      <Plus className="h-5 w-5 mr-2" />
      Logga aktivitet
    </Button>

    {activities.length === 0 && !loading ? (
      <div className="text-center py-12">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted mx-auto mb-4">
          <Dumbbell className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="text-muted-foreground">Inga aktiviteter idag</p>
      </div>
    ) : (
      <div className="space-y-2">
        {activities.map((a) => (
          <div key={a.id} className="flex items-center gap-3 p-3 rounded-2xl bg-card border border-border">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-lighter">
              <Dumbbell className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">{a.activity}</p>
              {a.source !== 'health_steps' && <p className="text-xs text-muted-foreground flex items-center gap-2">
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{a.duration_min} min</span>
                <span className="flex items-center gap-1"><Flame className="h-3 w-3" />cirka {Math.round(a.estimated_kcal)} kcal</span>
                {a.distance_km && <span>• {a.distance_km} km</span>}
              </p>}
            </div>
            <button
              onClick={() => handleDelete(a.id)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    )}

    {/* Add activity sheet */}
    {showAdd && (
      <div className="fixed inset-0 z-[60] bg-black/40 flex items-end justify-center animate-fade-in">
        <div className="w-full max-w-md bg-background rounded-t-3xl p-5 animate-slide-up max-h-[90vh] overflow-y-auto no-scrollbar pb-28">
          <div className="flex justify-center pt-1 pb-3">
            <div className="h-1.5 w-10 rounded-full bg-muted" />
          </div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold">Logga aktivitet</h2>
            <button onClick={() => setShowAdd(false)} className="p-2 rounded-xl hover:bg-muted">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Aktivitet</label>
              <div className="flex flex-wrap gap-2">
                {ACTIVITIES.map((a) => (
                  <button
                    key={a.name}
                    onClick={() => setActivityName(a.name)}
                    className={cn(
                      'px-3 py-2 rounded-xl text-sm font-medium border-2',
                      activityName === a.name
                        ? 'border-primary bg-primary text-white'
                        : 'border-border',
                    )}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">Varaktighet (min)</label>
              <Input
                type="number"
                min={1}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="h-12 rounded-xl"
              />
            </div>

            <div>
              <label className="text-sm font-medium">Distans (km) – frivilligt</label>
              <Input
                type="number"
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
                placeholder="Valfritt"
                className="h-12 rounded-xl"
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Intensitet</label>
              <div className="grid grid-cols-3 gap-2">
                {INTENSITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setIntensity(opt.value)}
                    className={cn(
                      'py-2 rounded-xl text-sm font-medium border-2',
                      intensity === opt.value
                        ? 'border-primary bg-primary text-white'
                        : 'border-border',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <Button disabled={saving || !Number.isInteger(Number(duration)) || Number(duration) <= 0} onClick={handleAddActivity} className="w-full h-12 rounded-xl">
              Lägg till
            </Button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
