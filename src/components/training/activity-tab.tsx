import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Dumbbell, Flame, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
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
    <Dialog open={showAdd} onOpenChange={setShowAdd}>
      <MovementWeekCard editable revision={revision} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Dagens aktivitet</h2>
        <DialogTrigger asChild>
          <Button className="min-h-11 gap-2">
            <Plus className="size-4" aria-hidden />
            Logga aktivitet
          </Button>
        </DialogTrigger>
      </div>
      <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
        Rörelse räknas inte om till matpoäng. Den gör nytta ändå: för hjärtat, humöret och sömnen.
      </p>
      {/* Summary */}
      {totalMin > 0 && (
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Total tid</p>
            <p className="text-3xl font-light tabular-nums">{totalMin} <span className="text-sm font-normal text-muted-foreground">min</span></p>
          </div>
          <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Uppskattad energi</p>
            <p className="text-3xl font-light tabular-nums">{Math.round(totalKcal)} <span className="text-sm font-normal text-muted-foreground">kcal</span></p>
          </div>
        </div>
      )}

      {activities.length === 0 && !loading ? (
        <div className="flex items-center gap-2 rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-card">
          <Dumbbell className="size-4" aria-hidden />
          <p>Inga aktiviteter idag</p>
        </div>
      ) : (
        <div className="space-y-2">
          {activities.map((a) => (
            <div key={a.id} className="flex items-center gap-3 p-3 rounded-3xl bg-card text-card-foreground shadow-card">
              <Dumbbell className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                {a.source === 'outdoor'
                  ? <Link to={`/app/traning/ute?pass=${a.id}`} className="inline-flex min-h-8 items-center text-sm font-medium text-brand underline underline-offset-2">{a.activity} ute</Link>
                  : <p className="font-medium text-sm">{a.activity}</p>}
                {a.source !== 'health_steps' && <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock className="size-4" aria-hidden />{a.duration_min} min</span>
                  <span className="flex items-center gap-1"><Flame className="size-4" aria-hidden />cirka {Math.round(a.estimated_kcal)} kcal</span>
                  {a.distance_km && <span>• {a.distance_km} km</span>}
                </p>}
              </div>
              <button
                onClick={() => {
                  if (a.source !== 'outdoor' || window.confirm('Ta bort utepasset och dess sparade rutt?')) void handleDelete(a.id);
                }}
                aria-label={`Ta bort ${a.activity}`}
                className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <DialogContent aria-describedby={undefined} className="max-h-[85dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-3xl border-0 shadow-card sm:rounded-3xl">
        <DialogHeader className="pr-10 text-left">
          <DialogTitle>Logga aktivitet</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Aktivitet</legend>
            <div className="flex flex-wrap gap-2">
              {ACTIVITIES.map((a) => (
                <button
                  key={a.name}
                  onClick={() => setActivityName(a.name)}
                  aria-pressed={activityName === a.name}
                  className={cn(
                    'min-h-11 rounded-xl border px-3 text-sm font-medium',
                    activityName === a.name
                      ? 'border-current bg-brand-soft text-foreground'
                      : 'border-border',
                  )}
                >
                  {a.name}
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="activity-duration" className="text-sm font-medium">Varaktighet (min)</label>
            <Input
              id="activity-duration"
              type="number"
              min={1}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="h-12 rounded-xl"
            />
          </div>

          <div>
            <label htmlFor="activity-distance" className="text-sm font-medium">Distans (km) – frivilligt</label>
            <Input
              id="activity-distance"
              type="number"
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              placeholder="Valfritt"
              className="h-12 rounded-xl"
            />
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Intensitet</legend>
            <div className="grid grid-cols-3 gap-2">
              {INTENSITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setIntensity(opt.value)}
                  aria-pressed={intensity === opt.value}
                  className={cn(
                    'min-h-11 rounded-xl border text-sm font-medium',
                    intensity === opt.value
                      ? 'border-current bg-brand-soft text-foreground'
                      : 'border-border',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          <Button disabled={saving || !Number.isInteger(Number(duration)) || Number(duration) <= 0} onClick={handleAddActivity} className="w-full h-12 rounded-xl">
            Lägg till
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
