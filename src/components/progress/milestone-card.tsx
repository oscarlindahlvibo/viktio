import { CalendarCheck, Check, Dumbbell, Footprints, Percent, Scale } from 'lucide-react';
import type { progressMilestones } from '@/lib/progress/activity';
import { card, sectionTitle } from './presentation';

export function MilestoneCard({ streak, milestones, pointsPaused }: {
  streak: number;
  milestones: ReturnType<typeof progressMilestones>;
  pointsPaused: boolean;
}) {
  const badges = [
    ...(pointsPaused ? [] : [
      { title: 'Första kilot', Icon: Scale, achieved: milestones.firstKilo },
      { title: '5 % av startvikten', Icon: Percent, achieved: milestones.fivePercent },
    ]),
    { title: '10 träningspass', Icon: Dumbbell, achieved: milestones.tenSessions },
    { title: 'Första 5 km ute totalt', Icon: Footprints, achieved: milestones.fiveKm },
  ];

  return (
    <section aria-labelledby="progress-milestones" className={card}>
      <h2 id="progress-milestones" className={sectionTitle}>Sviter och milstolpar</h2>
      <div className="my-3 flex items-center gap-3 rounded-2xl bg-category-progress-soft p-3 text-category-progress">
        <CalendarCheck size={23} className="shrink-0" aria-hidden />
        <div>
          <p className="text-base font-semibold">{streak} {streak === 1 ? 'vecka' : 'veckor'} i rad</p>
          <p className="text-xs">{streak ? 'Med loggning eller rörelse' : 'Sviten börjar när du loggar eller rör på dig.'}</p>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-2">
        {badges.map(({ title, Icon, achieved }) => (
          <li key={title} className="flex min-h-[72px] items-center gap-2 rounded-2xl border border-border p-2">
            <span className={`relative grid size-8 shrink-0 place-items-center rounded-xl ${achieved ? 'bg-category-progress-soft text-category-progress' : 'bg-muted text-muted-foreground'}`}>
              <Icon size={16} aria-hidden />
              {achieved && <Check size={13} strokeWidth={3} className="absolute -bottom-1 -right-1 rounded-full bg-category-progress-soft" aria-hidden />}
            </span>
            <span className="text-xs font-medium">
              {title}
              {achieved && <span className="sr-only">, uppnådd</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
