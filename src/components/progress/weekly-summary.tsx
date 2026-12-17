import { useState } from 'react';
import { Activity, CalendarDays, ChevronLeft, ChevronRight, Dumbbell, Footprints, Moon, Route, Utensils } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { movementWeek } from '@/lib/activity';
import { shiftLocalDate } from '@/lib/dates';
import { Link } from '@/lib/navigation';
import { summarizeProgressWeek, type FoodDay, type Movement, type SleepByDay } from '@/lib/progress/activity';
import { calendarDate, card, numberFormat, sectionTitle, shortDate } from './presentation';

interface WeeklySummaryProps {
  today: string;
  food: FoodDay[];
  loggedDates: ReadonlySet<string>;
  movement: Movement[];
  steps: ReadonlyMap<string, number>;
  pointsPaused: boolean;
  sleepByDay?: SleepByDay;
}

export function WeeklySummary({ today, food, loggedDates, movement, steps, pointsPaused, sleepByDay }: WeeklySummaryProps) {
  const [offset, setOffset] = useState(0);
  const start = shiftLocalDate(movementWeek(today).start, offset * 7);
  const end = shiftLocalDate(start, 6);
  const week = summarizeProgressWeek(start, today, food, loggedDates, movement, steps, sleepByDay);
  const range = `${shortDate.format(calendarDate(start))}–${shortDate.format(calendarDate(end))} ${end.slice(0, 4)}`;

  return (
    <section aria-labelledby="progress-week" className={card}>
      <h2 id="progress-week" className={sectionTitle}>Veckosammanfattning</h2>
      <div className="my-3 flex items-center justify-between gap-1 rounded-2xl bg-muted p-1 text-center">
        <button type="button" aria-label="Föregående vecka" onClick={() => setOffset((week) => week - 1)}
          className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-card">
          <ChevronLeft size={18} aria-hidden />
        </button>
        <div aria-live="polite">
          <p className="text-sm font-semibold">{range}</p>
          {offset === 0 && <p className="text-xs text-muted-foreground">Den här veckan</p>}
        </div>
        <button type="button" aria-label="Nästa vecka" onClick={() => setOffset((week) => week + 1)} disabled={offset === 0}
          className="grid size-11 shrink-0 place-items-center rounded-xl enabled:hover:bg-card disabled:opacity-40">
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {!pointsPaused && <Metric Icon={Utensils} label="Poäng per matloggad dag" value={week.averagePoints == null ? '—' : numberFormat.format(week.averagePoints)} />}
        <Metric Icon={CalendarDays} label="Dagar med loggning" value={`${week.loggedDays} av 7`} />
        <Metric Icon={Activity} label="Aktiva minuter" value={numberFormat.format(week.activeMinutes)} />
        <Metric Icon={Dumbbell} label="Träningspass" value={numberFormat.format(week.trainingCount)} />
        <Metric Icon={Route} label="Utepass" value={numberFormat.format(week.outdoorCount)}
          detail={week.outdoorCount > 0 ? `${numberFormat.format(week.outdoorKm)} km totalt` : undefined} />
        {week.steps != null && <Metric Icon={Footprints} label="Steg" value={numberFormat.format(week.steps)} />}
      </dl>
      <div className="mt-4 flex min-h-12 items-center gap-3 border-t border-border pt-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-category-progress-soft text-category-progress">
          <Moon size={17} aria-hidden />
        </span>
        <div>
          <p className="text-sm font-semibold">Sömn</p>
          {week.sleepMinutes == null
            ? <Link href="/app/livsstil" className="inline-flex min-h-8 items-center text-xs text-muted-foreground underline underline-offset-2">Logga sömn i din dagliga incheckning</Link>
            : <p className="text-xs text-muted-foreground">{Math.floor(week.sleepMinutes / 60)} tim {week.sleepMinutes % 60} min i snitt per natt</p>}
        </div>
      </div>
    </section>
  );
}

function Metric({ Icon, label, value, detail }: { Icon: LucideIcon; label: string; value: string; detail?: string }) {
  return (
    <div className="flex min-w-0 items-start gap-2 rounded-2xl bg-background p-2.5">
      <Icon aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground" />
      <div>
        <dt className="text-[11px] leading-tight text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 text-lg font-semibold leading-tight tracking-tight tabular-nums">{value}</dd>
        {detail && <dd className="mt-0.5 text-xs text-muted-foreground">{detail}</dd>}
      </div>
    </div>
  );
}
