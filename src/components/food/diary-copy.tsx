import { useState } from 'react';
import { Ellipsis } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { MEALS, formatLogDate, readLogDate } from '@/lib/log-context';
import { toLocalDate } from '@/lib/dates';
import type { MealType } from '@/lib/types';

export function DiaryCopy({ date, busy, onCopy }: {
  date: string;
  busy: boolean;
  onCopy: (destination: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [destination, setDestination] = useState('');
  const valid = readLogDate(new URLSearchParams({ date: destination })) != null
    && destination !== date && destination <= toLocalDate();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label="Öppna dagbokens meny" className="h-11 w-11 shrink-0">
          <Ellipsis className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-3xl pr-12">
        <SheetTitle>Kopiera dag till …</SheetTitle>
        <SheetDescription className="my-2">Kopiera alla måltider från {formatLogDate(date)}.</SheetDescription>
        <form className="space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          if (valid && await onCopy(destination)) setOpen(false);
        }}>
          <label className="block text-sm font-medium">
            Välj datum
            <Input required type="date" value={destination} max={toLocalDate()}
              onChange={(event) => setDestination(event.target.value)} className="mt-1 min-h-[44px]" />
          </label>
          <Button type="submit" className="min-h-[44px] w-full" disabled={!valid || busy}>
            {busy ? 'Kopierar…' : 'Kopiera dag'}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export function CopyYesterdayButton({ meal, disabled, onCopy }: {
  meal: MealType;
  disabled: boolean;
  onCopy: (meal: MealType) => void;
}) {
  return (
    <button type="button" disabled={disabled} onClick={() => onCopy(meal)}
      aria-label={`Samma som igår · ${MEALS[meal]}`}
      className="min-h-[44px] rounded-xl px-2 text-sm font-medium text-muted-foreground hover:bg-muted disabled:opacity-50">
      Samma som igår
    </button>
  );
}
