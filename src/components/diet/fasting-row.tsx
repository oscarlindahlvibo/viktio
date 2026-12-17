import { useEffect, useState } from 'react';
import { fastingReferenceKcal, fastingStatus, windowTimes, type DietSettings } from '@/lib/diet';
import { toLocalDate } from '@/lib/dates';
import type { Sex } from '@/lib/types';

export function FastingRow({ settings, date, sex }: { settings: DietSettings; date: string; sex?: Sex | null }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const isToday = date === toLocalDate(now);
  const status = fastingStatus(settings, isToday ? now : new Date(`${date}T12:00:00`));
  if (!status) return null;
  const minutes = Math.max(0, Math.ceil((status.nextChange.getTime() - now.getTime()) / 60_000));
  const reference = fastingReferenceKcal(sex ?? null);
  return (
    <div className="border-t border-hero-foreground/20 py-3 text-center text-sm text-hero-foreground">
      <p>{settings.fasting_mode} · {isToday || settings.fasting_mode === '5:2' ? status.label : 'Planerat ätfönster'}</p>
      {settings.fasting_mode === '5:2' ? (
        <p className="mt-1 text-xs">
          {status.lowEnergyDay
            ? `Metodens referens: ${reference ?? '500–600'} kcal. Appens vanliga energimål behålls.`
            : 'Ditt vanliga energimål gäller.'}
        </p>
      ) : (
        <>
          <p className="mt-1">Ätfönster {windowTimes(settings)}</p>
          {isToday && <p className="mt-1">{status.eating ? 'Stänger' : 'Öppnar'} om {Math.floor(minutes / 60)} tim {minutes % 60} min</p>}
          <p className="mt-1 text-xs">Ät när du behöver. Tiderna är ett stöd.</p>
        </>
      )}
    </div>
  );
}
