
import { useLayoutEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { readLogDate } from '@/lib/log-context';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toLocalDate } from '@/lib/dates';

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

  const selectedDate = new Date(date + 'T00:00:00');

  const goPrev = () => {
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    changeDate(toLocalDate(d));
  };

  const goNext = () => {
    if (date >= today) return;
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() + 1);
    changeDate(toLocalDate(d));
  };

  const formatted = selectedDate.toLocaleDateString('sv-SE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="flex items-center justify-between mb-2">
      <button
        onClick={goPrev}
        aria-label="Föregående dag"
        className="grid h-11 w-11 place-items-center rounded-xl hover:bg-muted transition-colors"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="text-center">
        <p className="text-sm font-semibold">{formatted.charAt(0).toUpperCase()}{formatted.slice(1)}</p>
        {date === today && (
          <p className="text-xs text-primary">Idag</p>
        )}
      </div>
      <button
        onClick={goNext}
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
