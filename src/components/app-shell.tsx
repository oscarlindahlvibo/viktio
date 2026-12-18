import { BrandLogo } from '@/components/brand/brand-logo';

import { readLogContext, withLogContext } from '@/lib/log-context';
import { Link, usePathname, useSearchParams } from '@/lib/navigation';
import { Home, UtensilsCrossed, BookOpen, CalendarDays, Dumbbell, ChartNoAxesCombined, Moon } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { useMealReminderListener } from '@/components/food/meal-reminder-listener';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/app', label: 'Idag', icon: Home },
  { href: '/app/mat', label: 'Mat', icon: UtensilsCrossed },
  { href: '/app/plan', label: 'Veckoplan', icon: CalendarDays, wideOnly: true },
  // Recipes are one tap away from Mat on phones; wide screens keep the shortcut.
  { href: '/app/recept', label: 'Recept', icon: BookOpen, wideOnly: true },
  { href: '/app/traning', label: 'Träning', icon: Dumbbell },
  { href: '/app/somn', label: 'Sömn', icon: Moon, also: ['/app/larm'] },
  { href: '/app/utveckling', label: 'Framsteg', icon: ChartNoAxesCombined },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  useMealReminderListener(user?.id);
  const pathname = usePathname();
  const context = readLogContext(useSearchParams());

  return (
    <div className="min-h-screen bg-background">
      <div className="relative mx-auto min-h-screen max-w-md bg-background md:max-w-3xl xl:max-w-screen-2xl [--app-nav-offset:calc(4.5rem+env(safe-area-inset-bottom))]">
        <header className="flex items-center justify-between px-5 pb-1 pt-[max(1rem,env(safe-area-inset-top))] md:px-7">
          <Link href="/app" aria-label="Viktio, Idag" className="inline-flex min-h-11 items-center text-brand"><BrandLogo className="h-8" /></Link>
          <Link href="/app/profil" className="inline-flex min-h-11 items-center rounded-full bg-brand-soft px-4 text-xs font-semibold text-brand">Min profil</Link>
        </header>
        <main className="min-h-screen pb-[var(--app-nav-offset)]">{children}</main>

        {/* Bottom Navigation */}
        <nav aria-label="Huvudmeny" className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md md:max-w-3xl xl:max-w-5xl z-50 glass border-t border-border safe-bottom">
          <div className="flex items-center justify-around gap-1 px-2 py-2">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === '/app'
                  ? pathname === '/app'
                  : [item.href, ...(('also' in item && item.also) || [])].some((href) => pathname?.startsWith(href));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href === '/app' || item.href === '/app/mat' || item.href === '/app/plan' || item.href === '/app/recept'
                    ? withLogContext(item.href, context)
                    : item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex flex-col items-center gap-1 min-h-11 min-w-11 px-1 py-2 rounded-xl transition-all tap-scale',
                    item.wideOnly && 'hidden md:flex',
                    isActive ? 'text-brand' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span className={cn('grid h-7 w-11 place-items-center rounded-full', isActive && 'bg-brand-soft')}>
                    <Icon aria-hidden="true" className="h-5 w-5 stroke-[1.65]" />
                  </span>
                  <span className="text-[11px] font-medium leading-none">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
