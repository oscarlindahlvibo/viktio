import { useEffect, useState } from 'react';
import { ChevronRight, Route } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { clockTime, distanceKm } from '@/lib/outdoor/format';
import { outdoorActivities } from '@/lib/outdoor/math';
import { listOutdoorSessions, type OutdoorPreview } from '@/lib/outdoor/sessions';

const pageSize = 15;

export function OutdoorHistory({ userId }: { userId: string }) {
  const [sessions, setSessions] = useState<OutdoorPreview[]>([]);
  const [offset, setOffset] = useState(0);
  const [retry, setRetry] = useState(0);
  const [more, setMore] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    setStatus('loading');
    void listOutdoorSessions(userId, offset, pageSize + 1).then((rows) => {
      if (!active) return;
      setSessions((previous) => [...previous.slice(0, offset), ...rows.slice(0, pageSize)]);
      setMore(rows.length > pageSize);
      setStatus('ready');
    }).catch(() => {
      if (active) setStatus('error');
    });
    return () => { active = false; };
  }, [userId, offset, retry]);

  return (
    <section className="space-y-2">
      <h2 className="font-semibold">Utepass</h2>
      {sessions.map((session) => (
        <Link key={session.id} to={`/app/traning/ute?pass=${session.id}&fran=historik`}
          className="flex items-center gap-3 rounded-3xl bg-card p-4 text-card-foreground shadow-card">
          <Route className="size-5 shrink-0 text-brand" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{outdoorActivities[session.activity_type]}</p>
            <p className="text-xs text-muted-foreground">
              {new Date(session.started_at).toLocaleDateString('sv-SE')} · {distanceKm(session.distance_m)} km · {clockTime(session.moving_seconds)}
            </p>
          </div>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      ))}
      {status === 'loading' && <p role="status" className="text-sm text-muted-foreground">Hämtar utepass …</p>}
      {status === 'error' && <div>
        <p role="status" className="text-sm text-muted-foreground">Utepassen kunde inte hämtas.</p>
        <Button variant="ghost" onClick={() => setRetry((value) => value + 1)}>Försök igen</Button>
      </div>}
      {status === 'ready' && !sessions.length && <p className="text-sm text-muted-foreground">Inga sparade utepass ännu.</p>}
      {status === 'ready' && more && <Button variant="outline" onClick={() => setOffset(sessions.length)}>Visa fler</Button>}
    </section>
  );
}
