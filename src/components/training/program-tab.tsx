import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, Clock, Dumbbell, Home, Play } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Link } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { PROGRAMS, programByKey, type Program } from '@/lib/training';
import { STARTER_KEY, type StarterEnrollment } from '@/lib/starter-program';
import { StarterProgramCard } from './starter-program-card';

export function useActiveProgram() {
  const { user } = useAuth();
  const [state, setState] = useState<{ owner: string; row: (StarterEnrollment & { program_key: string }) | null; failed: boolean }>();
  const userId = user?.id;
  const currentUserId = useRef(userId);
  currentUserId.current = userId;

  const load = async () => {
    if (!userId) return;
    const { data, error } = await supabase.from('training_programs')
      .select('program_key, next_day, started_at, starter_deferred_until, starter_deferred_day')
      .eq('user_id', userId).maybeSingle();
    if (currentUserId.current === userId) setState({ owner: userId, row: data, failed: !!error });
  };

  useEffect(() => {
    load();
  }, [userId]);

  const row = state?.owner === userId ? state?.row : null;
  return {
    userId,
    program: programByKey(row?.program_key),
    starter: row?.program_key === STARTER_KEY ? row : null,
    nextDay: row?.next_day ?? 0,
    loading: state?.owner !== userId,
    failed: state?.owner === userId && state?.failed,
    reload: load,
  };
}

export function NextSessionCard({ program, nextDay }: { program: Program; nextDay: number }) {
  const day = program.days[nextDay % program.days.length];
  return (
    <section className="mb-6 space-y-4 rounded-3xl bg-surface p-6 text-foreground shadow-card">
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">Nästa pass</p>
        <h2 className="text-2xl font-semibold tracking-tight">{day.name}</h2>
        <p className="text-sm text-muted-foreground">{program.name}</p>
      </div>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Clock className="size-4 shrink-0" aria-hidden />
        {day.exercises.length} övningar · cirka {program.minutes} min
      </p>
      <Button asChild className="min-h-11 gap-2">
        <Link href={`/app/traning/pass?program=${program.key}&day=${nextDay % program.days.length}`}>
          <Play className="size-4" aria-hidden /> Starta pass
        </Link>
      </Button>
    </section>
  );
}

export function ProgramTab({ activeProgram }: { activeProgram: ReturnType<typeof useActiveProgram> }) {
  const { userId, program: active, starter, nextDay, reload, loading, failed } = activeProgram;
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<'all' | 'home' | 'gym'>('all');

  const choose = async (key: string) => {
    if (!userId || saving || loading || failed) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('training_programs').upsert({
        user_id: userId, program_key: key, next_day: 0, started_at: new Date().toISOString(),
        starter_deferred_until: null, starter_deferred_day: null,
      });
      if (error) throw error;
      await reload();
    } catch {
      toast.error('Kunde inte välja program');
    } finally {
      setSaving(false);
    }
  };

  const visible = PROGRAMS.filter((p) => filter === 'all' || p.location === filter);

  return (
    <div>
      {active && <NextSessionCard program={active} nextDay={nextDay} />}
      {starter && userId && <StarterProgramCard key={starter.next_day} plan={starter} userId={userId} reload={reload} />}
      {failed && <p className="text-sm text-muted-foreground mb-4">Programmet kunde inte hämtas.</p>}
      {!starter && (
        <section className="rounded-3xl bg-card text-card-foreground shadow-card p-4 mb-4 space-y-2">
          <h2 className="font-semibold">Kom igång</h2>
          <p className="text-sm text-muted-foreground">Fyra veckor med korta promenader eller sittande rörelse och enkel styrka. Du väljer takten.</p>
          <Button className="min-h-11" variant="outline" disabled={saving || loading || !!failed} onClick={() => choose(STARTER_KEY)}>
            Välj Kom igång
          </Button>
        </section>
      )}

      <div className="flex gap-2 mb-3">
        {(['all', 'home', 'gym'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cn('min-h-11 rounded-full px-4 text-sm font-medium', filter === f ? 'bg-brand-soft text-foreground' : 'text-muted-foreground hover:bg-muted')}
          >
            {f === 'all' ? 'Alla' : f === 'home' ? 'Hemma' : 'Gym'}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.map((p) => {
          const isActive = active?.key === p.key;
          return (
            <div key={p.key} className="rounded-3xl bg-card p-4 text-card-foreground shadow-card">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.description}</p>
                </div>
                {isActive && <span className="flex shrink-0 items-center gap-1 text-sm text-brand"><Check className="size-4" aria-hidden />Aktivt</span>}
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mb-3">
                <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{p.perWeek} pass/vecka</span>
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />ca {p.minutes} min</span>
                <span className="flex items-center gap-1">{p.location === 'home' ? <Home className="h-3 w-3" /> : <Dumbbell className="h-3 w-3" />}{p.location === 'home' ? 'Hemma' : 'Gym'}</span>
                <span>{p.level === 'beginner' ? 'Nybörjare' : 'Van'}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {p.days.map((d) => (
                  <span key={d.name} className="px-2 py-0.5 rounded-full bg-muted text-xs">{d.name}</span>
                ))}
              </div>
              {!isActive && (
                <Button variant="outline" className="w-full rounded-xl h-10" disabled={saving || loading || !!failed} onClick={() => choose(p.key)}>
                  Välj program
                </Button>
              )}
            </div>
          );
        })}
      </div>

      <Link href="/app/traning/pass" className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground">
        <Play className="h-4 w-4" /> Starta ett eget pass
      </Link>
    </div>
  );
}
