import { Settings } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { ReminderSettings } from '@/components/reminder-settings';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { ThemeSettings } from './theme-settings';

export function AppSettings({ userId, pointsPaused }: { userId: string; pointsPaused: boolean }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="ghost" className="gap-2 px-2 text-muted-foreground">
          <Settings className="h-4 w-4" aria-hidden="true" /> Inställningar
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" aria-describedby={undefined}
        className="mx-auto max-h-[90dvh] max-w-md space-y-4 overflow-y-auto rounded-t-3xl pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <SheetTitle>Inställningar</SheetTitle>
        <div className="rounded-3xl bg-card shadow-card px-4 py-2"><ThemeSettings /></div>
        <ReminderSettings userId={userId} pointsPaused={pointsPaused} />
        <Link href="/app/profil" className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-medium text-brand hover:bg-muted">
          Profil
        </Link>
      </SheetContent>
    </Sheet>
  );
}
