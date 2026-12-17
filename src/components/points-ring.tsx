import { formatPoints } from '@/lib/points';

interface PointsRingProps {
  used: number;
  budget: number | null;
  remaining: number | null;
  hero?: boolean;
  unit?: string;
}

export function PointsRing({ used, budget, remaining, hero = false, unit = 'poäng' }: PointsRingProps) {
  const percentage = budget !== null && budget > 0 ? Math.min(Math.max((used / budget) * 100, 0), 100) : 0;

  return (
    <div className="relative mx-auto grid aspect-square w-full max-w-[224px] place-items-center">
      <svg aria-hidden="true" viewBox="0 0 224 224" className="absolute inset-0 h-full w-full -rotate-90">
        <circle cx="112" cy="112" r="105" fill="none" strokeWidth="5" className={hero ? 'stroke-hero-track' : 'stroke-muted'} />
        {percentage > 0 && (
          <circle
            cx="112"
            cy="112"
            r="105"
            pathLength="100"
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={100}
            strokeDashoffset={100 - percentage}
            className={`${hero ? 'stroke-hero-accent' : 'stroke-brand'} motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500`}
          />
        )}
      </svg>
      <div className="relative text-center">
        <p className={`text-sm font-medium ${hero ? 'text-hero-foreground' : 'text-muted-foreground'}`}>{unit === 'poäng' ? 'Poäng' : unit} kvar</p>
        <p className="my-1 text-[4rem] font-medium leading-none tracking-tight">{remaining === null ? '–' : formatPoints(remaining)}</p>
        <p className={`text-sm ${hero ? 'text-hero-foreground' : 'text-muted-foreground'}`}>av {budget === null ? '–' : formatPoints(budget)}</p>
      </div>
    </div>
  );
}
