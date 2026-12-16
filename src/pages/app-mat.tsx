
import { readLogContext, withLogContext } from '@/lib/log-context';
import { Link, useSearchParams } from '@/lib/navigation';
import { Plus, ScanLine, BookOpen, CalendarDays, UtensilsCrossed } from 'lucide-react';
import { useFoodFavorites } from '@/components/food/favorites';
import { QuickFoodLists } from '@/components/food/quick-food-lists';

export default function MatPage() {
  const context = readLogContext(useSearchParams());
  const favorites = useFoodFavorites();

  return (
    <div className="px-4 pt-6 pb-4 min-h-screen">
      <h1 className="text-2xl font-bold mb-4">Mat</h1>

      <QuickFoodLists context={context} favorites={favorites} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 mb-6">
        <Link
          href={withLogContext('/app/mat/sok', context)}
          className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border tap-scale"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary">
            <Plus className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <p className="font-semibold">Lägg till mat</p>
            <p className="text-xs text-muted-foreground">Sök eller skanna</p>
          </div>
        </Link>
        <Link
          href={withLogContext('/app/mat/skanna', context)}
          className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border tap-scale"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-chart-2">
            <ScanLine className="h-6 w-6 text-slate-950" />
          </div>
          <div>
            <p className="font-semibold">Skanna vara</p>
            <p className="text-xs text-muted-foreground">Använd kameran</p>
          </div>
        </Link>
        <Link
          href={withLogContext('/app/mat/sparade', context)}
          className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border tap-scale"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-chart-3">
            <BookOpen className="h-6 w-6 text-slate-950" />
          </div>
          <div>
            <p className="font-semibold">Mina måltider</p>
            <p className="text-xs text-muted-foreground">Sparade kombinationer</p>
          </div>
        </Link>
        <Link
          href={withLogContext('/app/recept', context)}
          className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border tap-scale"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-chart-4">
            <UtensilsCrossed className="h-6 w-6 text-slate-950" />
          </div>
          <div>
            <p className="font-semibold">Recept</p>
            <p className="text-xs text-muted-foreground">Hitta inspiration</p>
          </div>
        </Link>
        <Link href={withLogContext('/app/plan', context)}
          className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 tap-scale">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary-lighter text-primary">
            <CalendarDays className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="font-semibold">Veckoplan</p>
            <p className="text-xs text-muted-foreground">Planera måltider</p>
          </div>
        </Link>
      </div>

    </div>
  );
}
