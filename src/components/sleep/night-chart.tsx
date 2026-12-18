import { clockText, type SleepSession } from '@/lib/sleep/model';
const phases = { awake: { label: 'Vaken', y: 12, color: '#b77935' }, light: { label: 'Lätt', y: 48, color: '#7388a8' }, deep: { label: 'Djup', y: 84, color: '#716ba5' }, gap: { label: 'Lucka', y: 110, color: '#9ca3af' } };
export function NightChart({ session }: { session: SleepSession }) {
  const start = Date.parse(session.started_at), end = Date.parse(session.ended_at), length = Math.max(end - start, 1);
  const x = (n: number) => 52 + (n - start) / length * 238;
  return <figure aria-label="Uppskattade sömnfaser under natten" className="space-y-2">
    <svg viewBox="0 0 300 135" role="img" aria-label="Sömngraf. Vaken överst, lätt sömn i mitten, djup sömn nederst. Streckade fält visar luckor." className="w-full">
      {Object.entries(phases).map(([key, p]) => <g key={key}><text x="0" y={p.y + 9} fontSize="10" fill="currentColor">{p.label}</text><line x1="50" x2="292" y1={p.y + 6} y2={p.y + 6} stroke="currentColor" opacity="0.08" /></g>)}
      {session.stages.map((s, i) => <rect key={i} x={x(s.at)} width={Math.max(1, s.duration / length * 238)} y={phases[s.phase].y} height={s.phase === 'gap' ? 8 : 13} rx="2" fill={phases[s.phase].color} opacity={s.phase === 'gap' ? 0.5 : 1} stroke={s.phase === 'gap' ? 'currentColor' : 'none'} strokeDasharray="2 3"><title>{phases[s.phase].label} {clockText(s.at)}–{clockText(s.at + s.duration)}</title></rect>)}
      {session.sound_events.map((s, i) => <circle key={i} cx={x(s.at)} cy="130" r="2" fill="#b77935"><title>{s.count} ljudtoppar, nivå {s.level.toFixed(2)}</title></circle>)}
    </svg>
    <div className="flex justify-between text-xs text-muted-foreground"><span>{clockText(start)}</span><span>{clockText(end)}</span></div>
    <figcaption className="text-xs leading-relaxed text-muted-foreground">Faserna är uppskattningar från telefonens rörelse. Ljudtoppar markeras med prickar och kan vara snarkning, prat eller andra ljud. Luckor räknas inte som sömn.</figcaption>
  </figure>;
}
