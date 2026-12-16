
import { readLogContext, withLogContext } from '@/lib/log-context';
import { Link, usePathname, useSearchParams } from '@/lib/navigation';
import { Home, UtensilsCrossed, BookOpen, CalendarDays, Dumbbell, TrendingUp } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { useMealReminderListener } from '@/components/food/meal-reminder-listener';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/app', label: 'Idag', icon: Home },
  { href: '/app/mat', label: 'Mat', icon: UtensilsCrossed },
  { href: '/app/plan', label: 'Veckoplan', icon: CalendarDays, wideOnly: true },
  { href: '/app/recept', label: 'Recept', icon: BookOpen },
  { href: '/app/traning', label: 'Träning', icon: Dumbbell },
  { href: '/app/utveckling', label: 'Utveckling', icon: TrendingUp },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  useMealReminderListener(user?.id);
  const pathname = usePathname();
  const context = readLogContext(useSearchParams());

  return (
    <div className="min-h-screen bg-background">
      <div className="relative mx-auto min-h-screen max-w-md bg-background md:max-w-3xl xl:max-w-screen-2xl [--app-nav-offset:calc(4.5rem+env(safe-area-inset-bottom))]">
        <main className="min-h-screen pb-[var(--app-nav-offset)]">{children}</main>

        {/* Bottom Navigation */}
        <nav aria-label="Huvudmeny" className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md md:max-w-3xl xl:max-w-5xl z-50 glass border-t border-border safe-bottom">
          <div className="flex items-center justify-around px-2 py-2">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === '/app'
                  ? pathname === '/app'
                  : pathname?.startsWith(item.href);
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
                    item.wideOnly && 'hidden xl:flex',
                    isActive ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  <Icon aria-hidden="true" className={cn('h-6 w-6', isActive && 'stroke-[2.5]')} />
                  <span className="text-[11px] font-medium">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
