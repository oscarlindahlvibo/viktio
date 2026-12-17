import { StarterProgramCard } from '@/components/training/starter-program-card';
import { useState } from 'react';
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
  const [tab, setTab] = useState<Tab>('today');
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
