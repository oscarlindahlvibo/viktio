import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { Support } from '@/components/coach/support';
import { CoachPlans } from '@/components/coach/plans';
import { WeeklyReflection } from '@/components/coach/weekly-reflection';
import { CoachReviewExport } from '@/components/coach/review-export';
import { useCoachClock } from '@/components/coach/coach-card';
import { coachRoutinePreferences } from '@/lib/coach/data';
import type { RoutinePreferences } from '@/lib/routines';
import { reflectionWeek } from '@/lib/coach/week';

export default function CoachPage() {
  const { user, profile, loading } = useAuth();
  const now = useCoachClock();
  const week = reflectionWeek(now);
  const ownProfile = profile && profile.id === user?.id ? profile : null;

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 pb-8 pt-8">
      <header className="flex items-center gap-2">
        <Link to="/app" aria-label="Till Idag" className="flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted">
          <ArrowLeft className="size-5 text-muted-foreground" aria-hidden />
        </Link>
        <h1 className="text-[2rem] font-semibold leading-tight tracking-tight">Stöd just nu</h1>
      </header>
      {loading && !user && <p role="status">Hämtar ditt konto</p>}
      {!loading && !user && <p>Logga in för att använda coachen.</p>}
      {user && (
        <div key={user.id} className="space-y-6">
          <Support userId={user.id} />
          <CoachPlans userId={user.id} />
          {week && <WeeklyReflection key={week.start} userId={user.id} start={week.start} end={week.end}
            preferences={coachRoutinePreferences((ownProfile ?? {}) as Partial<RoutinePreferences>)} />}
          <CoachReviewExport />
        </div>
      )}
    </div>
  );
}
