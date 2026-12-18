import { StarterProgramCard } from '@/components/training/starter-program-card';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Route, Headphones } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ActivityTab } from '@/components/training/activity-tab';
import { NextSessionCard, ProgramTab, useActiveProgram } from '@/components/training/program-tab';
import { ExerciseLibrary, useExercises } from '@/components/training/exercise-library';
import { HistoryTab } from '@/components/training/history-tab';

const TABS = [
  { key: 'today', label: 'Idag' },
  { key: 'program', label: 'Program' },
  { key: 'exercises', label: 'Övningar' },
  { key: 'history', label: 'Historik' },
] as const;

type Tab = (typeof TABS)[number]['key'];

function LibraryTab() {
  const catalog = useExercises();
  return <ExerciseLibrary catalog={catalog} />;
}

export default function TrainingPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get('vy');
  const tab: Tab = view === 'historik' ? 'history' : view === 'program' || view === 'exercises' ? view : 'today';
  const setTab = (next: Tab) => setParams((previous) => {
    const updated = new URLSearchParams(previous);
    if (next === 'today') updated.delete('vy');
    else updated.set('vy', next === 'history' ? 'historik' : next);
    return updated;
  }, { replace: true });
  const activeProgram = useActiveProgram();
  const { program, starter, userId, nextDay, reload, loading, failed } = activeProgram;

  return (
    <div className="mx-auto min-h-screen max-w-xl px-4 pb-8 pt-8">
      <h1 className="mb-6 text-[2rem] font-semibold leading-tight tracking-tight">Träning</h1>

      <nav aria-label="Träningsvyer" className="mb-6 grid grid-cols-4 gap-1 rounded-2xl bg-muted p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            aria-pressed={tab === t.key}
            className={cn('min-h-11 rounded-xl text-sm font-medium transition-colors', tab === t.key ? 'bg-card font-semibold text-brand shadow-card' : 'text-muted-foreground hover:text-foreground')}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'today' && (
        <>
          <Link to="/app/traning/ute" className="mb-4 flex min-h-16 items-center gap-3 rounded-3xl bg-brand-soft px-4 py-3 text-foreground shadow-card">
            <Route className="size-6 shrink-0 text-brand" aria-hidden />
            <span className="flex-1">
              <span className="block font-semibold">Starta utepass</span>
              <span className="block text-xs text-muted-foreground">Promenad, löpning eller cykling</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-brand" aria-hidden />
          </Link>
          <Link to="/app/traning/guidat" className="-mt-2 mb-4 flex min-h-14 items-center gap-3 rounded-3xl bg-card px-4 py-3 text-foreground shadow-card">
            <Headphones className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="flex-1">
              <span className="block text-sm font-semibold">Guidade pass och planer</span>
              <span className="block text-xs text-muted-foreground">Intervaller med röst, planer och egna pass</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
          {starter && userId ? (
            <StarterProgramCard key={starter.next_day} plan={starter} userId={userId} reload={reload} />
          ) : program ? (
            <NextSessionCard program={program} nextDay={nextDay} />
          ) : failed ? <p className="text-sm text-muted-foreground mb-4">Programmet kunde inte hämtas.</p> : !loading && (
            <button onClick={() => setTab('program')} className="mb-6 w-full space-y-2 rounded-3xl bg-surface p-6 text-left text-foreground shadow-card">
              <span className="block text-lg font-semibold">Välj ett träningsprogram</span>
              <span className="block text-sm text-muted-foreground">Färdiga program för hemma och gym – med pass, vilotimer och viktförslag.</span>
            </button>
          )}
          <ActivityTab />
        </>
      )}
      {tab === 'program' && <ProgramTab activeProgram={activeProgram} />}
      {tab === 'exercises' && <LibraryTab />}
      {tab === 'history' && <HistoryTab />}
    </div>
  );
}
