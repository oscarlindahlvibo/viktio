import { lazy, Suspense, type ReactNode } from 'react';
import { clockTime, distanceKm, pace, paceUnit } from '@/lib/outdoor/format';
import { outdoorActivities } from '@/lib/outdoor/math';
import type { OutdoorSession } from '@/lib/outdoor/sessions';

const RouteMap = lazy(() => import('./route-map'));

export function MapFallback() {
  return <div className="grid h-64 place-items-center rounded-3xl bg-muted text-sm text-muted-foreground">Laddar karta</div>;
}

export function OutdoorMetric({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return (
    <div className="min-w-0 rounded-3xl bg-card p-4 text-card-foreground shadow-card">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-3xl font-semibold leading-none tabular-nums">
        {value}{unit && <span className="text-xs font-medium text-muted-foreground">{unit}</span>}
      </dd>
    </div>
  );
}

export function SessionSummary({ session }: { session: OutdoorSession }) {
  const activity = session.activity_type;
  const elapsed = (Date.parse(session.finished_at) - Date.parse(session.started_at)) / 1000;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {session.guided ? `${session.guided.title}${session.guided.week ? ` (vecka ${session.guided.week}, pass ${session.guided.session})` : ''}${session.guided.completed ? '' : ', ej fullföljt'} · ` : ''}{outdoorActivities[activity]} · {new Date(session.started_at).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' })}
      </p>
      <Suspense fallback={<MapFallback />}>
        <RouteMap route={session.route} overview />
      </Suspense>
      <dl className="grid grid-cols-2 gap-3">
        <OutdoorMetric label="Distans" value={distanceKm(session.distance_m)} unit="km" />
        <OutdoorMetric label="Rörlig tid" value={clockTime(session.moving_seconds)} />
        <OutdoorMetric label="Total tid" value={clockTime(elapsed)} />
        <OutdoorMetric label={activity === 'bike' ? 'Snitthastighet' : 'Snittempo'} value={pace(activity, session.distance_m, session.moving_seconds)} unit={paceUnit(activity)} />
        <OutdoorMetric label="Stigning" value={session.elevation_gain_m ?? '–'} unit="m" />
        <OutdoorMetric label="Uppskattad energi" value={session.estimated_kcal} unit="kcal" />
      </dl>
      <section className="rounded-3xl bg-card p-4 text-card-foreground shadow-card">
        <h2 className="font-semibold">Kilometersplittar</h2>
        {session.splits.length ? (
          <table className="mt-2 w-full text-sm tabular-nums">
            <thead className="text-xs text-muted-foreground"><tr>
              <th scope="col" className="pb-2 text-left font-medium">Kilometer</th>
              <th scope="col" className="pb-2 text-right font-medium">Tid</th>
              {activity === 'bike' && <th scope="col" className="pb-2 text-right font-medium">km/h</th>}
            </tr></thead>
            <tbody>{session.splits.map((split) => (
              <tr key={split.kilometer} className="border-t border-border">
                <th scope="row" className="py-2 text-left font-medium">{split.kilometer}</th>
                <td className="text-right">{clockTime(split.seconds)}</td>
                {activity === 'bike' && <td className="text-right">{pace(activity, 1000, split.seconds)}</td>}
              </tr>
            ))}</tbody>
          </table>
        ) : <p className="mt-1 text-sm text-muted-foreground">Ingen hel kilometer registrerades.</p>}
      </section>
    </div>
  );
}
