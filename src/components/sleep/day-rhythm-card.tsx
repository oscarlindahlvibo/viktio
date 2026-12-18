import { useEffect, useState } from 'react';
import { AlarmClock, ChevronRight, Moon, Sunrise } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { nextAlarm } from '@/lib/alarm/ring';
import { durationText } from '@/lib/sleep/model';

type Phase = 'morning' | 'day' | 'evening';
type LastNight = { sleep_min: number; quality: number | null; ended_at: string };

export function dayPhase(date: Date): Phase {
  const h = date.getHours();
  if (h >= 4 && h < 11) return 'morning';
  if (h >= 19 || h < 4) return 'evening';
  return 'day';
}

function untilText(at: Date, now: Date) {
  const min = Math.max(0, Math.round((at.getTime() - now.getTime()) / 60_000));
  return min < 60 ? `om ${min} min` : `om ${Math.floor(min / 60)} h ${min % 60} min`;
}

const clock = (d: Date) => d.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });

/** Idag's sleep and alarm row: last night in the morning, the next alarm in the day, night mode in the evening. */
export function DayRhythmCard() {
  const { user } = useAuth();
  const [now, setNow] = useState(() => new Date());
  const [alarm, setAlarm] = useState<{ label: string; at: Date } | null>(null);
  const [night, setNight] = useState<LastNight | null>(null);
  const phase = dayPhase(now);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    void nextAlarm().then((next) => setAlarm(next && { label: next.alarm.label, at: next.at })).catch(() => undefined);
    return () => clearInterval(timer);
  }, []);

  const hour = now.getHours();
  useEffect(() => {
    if (!user || phase !== 'morning') return;
    const since = new Date(Date.now() - 16 * 3_600_000).toISOString();
    void supabase.from('sleep_sessions').select('sleep_min, quality, ended_at').eq('user_id', user.id).eq('completed', true)
      .gte('ended_at', since).order('ended_at', { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => setNight(data as LastNight | null));
  }, [user, phase, hour]);

  const alarmText = alarm ? `${clock(alarm.at)} · ${untilText(alarm.at, now)}` : null;

  if (phase === 'evening') {
    return (
      <section aria-label="Kväll" className="overflow-hidden rounded-3xl bg-[#172f28] p-4 text-[#fff8e9] shadow-card">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/10"><Moon className="size-5" aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Dags att varva ner</p>
            <p className="truncate text-xs text-[#c5d5ca]">{alarmText ? `Larm ${alarmText}` : 'Inget larm inställt'}</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link href="/app/somn/natt" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#e9b65e] text-sm font-semibold text-[#172f28]">
            <Moon className="size-4" aria-hidden />Nattläge
          </Link>
          <Link href="/app/larm" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white/10 text-sm font-medium">
            <AlarmClock className="size-4" aria-hidden />{alarm ? 'Ändra larm' : 'Ställ larm'}
          </Link>
        </div>
      </section>
    );
  }

  if (phase === 'morning') {
    return (
      <Link href="/app/somn" className="flex items-center gap-3 rounded-3xl bg-card p-4 shadow-card tap-scale">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fbe9c4] text-[#9a6a1c]"><Sunrise className="size-5" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{night ? `I natt sov du ${durationText(night.sleep_min)}` : 'God morgon'}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {night ? (night.quality != null ? `Uppskattad kvalitet ${night.quality} av 100` : 'Se hur natten såg ut') : 'Logga sömnen eller se historiken'}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    );
  }

  return (
    <Link href="/app/larm" className="flex items-center gap-3 rounded-3xl bg-card p-4 shadow-card tap-scale">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-muted text-muted-foreground"><AlarmClock className="size-5" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{alarm ? `Nästa larm ${clock(alarm.at)}` : 'Väckarklocka'}</span>
        <span className="block truncate text-xs text-muted-foreground">{alarm ? (alarm.label || untilText(alarm.at, now)) : 'Inget larm inställt'}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
