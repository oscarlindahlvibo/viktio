
import { readLogContext, withLogContext } from '@/lib/log-context';
import { Link, useSearchParams } from '@/lib/navigation';
import { Plus, ScanLine, BookOpen, Dumbbell, HeartPulse } from 'lucide-react';

const ACTIONS = [
  { label: 'Lägg till mat', href: '/app/mat/sok', icon: Plus, logFood: true },
  { label: 'Skanna vara', href: '/app/mat/skanna', icon: ScanLine, logFood: true },
  { label: 'Lägg till måltid', href: '/app/mat/sparade', icon: BookOpen, logFood: true },
  { label: 'Träning', href: '/app/traning', icon: Dumbbell },
  { label: 'Livsstil', href: '/app/livsstil', icon: HeartPulse },
];

export function QuickActions() {
  const context = readLogContext(useSearchParams());
  return (
    <div className="grid grid-cols-5 gap-2">
      {ACTIONS.map((action) => {
        const Icon = action.icon;
        const href = action.logFood ? withLogContext(action.href, context) : action.href;
        return (
          <Link
            key={action.label}
            href={href}
            className="flex flex-col items-center gap-2 tap-scale"
          >
            <div
              className="grid h-11 w-11 place-items-center rounded-xl bg-muted text-muted-foreground"
            >
              <Icon aria-hidden="true" className="h-5 w-5 stroke-[1.75]" />
            </div>
            <span className="text-[11px] font-medium text-center leading-tight">
              {action.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
