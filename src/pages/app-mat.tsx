import { ArrowUpRight, BookOpen, CalendarDays, ChevronRight, Plus, ScanLine, UtensilsCrossed } from 'lucide-react';
import { Link, useSearchParams } from '@/lib/navigation';
import { readLogContext, withLogContext } from '@/lib/log-context';

const FOOD_LINKS = [
  { href: '/app/mat/skanna', icon: ScanLine, title: 'Skanna vara', description: 'Sök med streckkoden' },
  { href: '/app/mat/sparade', icon: BookOpen, title: 'Mina måltider', description: 'Sparade kombinationer' },
  { href: '/app/recept', icon: UtensilsCrossed, title: 'Recept', description: 'Hitta inspiration' },
  { href: '/app/plan', icon: CalendarDays, title: 'Veckoplan', description: 'Planera måltider' },
];

export default function AppMatPage() {
  const context = readLogContext(useSearchParams());

  return (
    <div className="space-y-6 px-4 py-6 md:px-6">
      <h1 className="text-title font-semibold tracking-tight">Mat</h1>
      <Link href={withLogContext('/app/mat/sok', context)}
        className="group flex items-center gap-4 rounded-3xl bg-card p-5 shadow-card tap-scale">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
          <Plus className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-section font-semibold tracking-tight">Lägg till mat</span>
          <span className="block text-sm text-muted-foreground">Sök i livsmedelsdatabasen</span>
        </span>
        <ArrowUpRight className="h-5 w-5 shrink-0 stroke-[1.75] text-muted-foreground group-hover:text-brand" aria-hidden="true" />
      </Link>

      <div className="divide-y rounded-3xl bg-card px-4 shadow-card md:grid md:grid-cols-2 md:gap-x-6 md:divide-y-0">
        {FOOD_LINKS.map(({ href, icon: Icon, title, description }) => (
          <Link key={href} href={withLogContext(href, context)} className="group flex items-center gap-4 py-4 md:[&:nth-child(-n+2)]:border-b">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
              <Icon className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-muted-foreground">{description}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 stroke-[1.75] text-muted-foreground group-hover:text-brand" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </div>
  );
}
