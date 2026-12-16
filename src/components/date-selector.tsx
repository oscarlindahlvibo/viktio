
import { useLayoutEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { formatDiaryDate, readLogDate } from '@/lib/log-context';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';

interface DateSelectorProps {
  date: string;
  onChange: (date: string) => void;
}

export function DateSelector({ date, onChange }: DateSelectorProps) {
  const today = toLocalDate();
  const [params, setParams] = useSearchParams();
  const urlDate = readLogDate(params) ?? today;

  useLayoutEffect(() => {
    onChange(urlDate);
  }, [urlDate, onChange]);

  const changeDate = (nextDate: string) => {
    const nextParams = new URLSearchParams(params);
    nextParams.set('date', nextDate);
    setParams(nextParams, { replace: true });
    onChange(nextDate);
  };

  return (
    <div className="flex items-center justify-between mb-2">
      <button
        onClick={() => changeDate(shiftLocalDate(date, -1))}
        aria-label="Föregående dag"
        className="grid h-11 w-11 place-items-center rounded-xl hover:bg-muted transition-colors"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <h1 className="text-xl font-bold" aria-live="polite">{formatDiaryDate(date)}</h1>
      <button
        onClick={() => changeDate(shiftLocalDate(date, 1))}
        aria-label="Nästa dag"
        disabled={date >= today}
        className={cn(
          'grid h-11 w-11 place-items-center rounded-xl transition-colors',
          date >= today ? 'opacity-30 cursor-not-allowed' : 'hover:bg-muted',
        )}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
