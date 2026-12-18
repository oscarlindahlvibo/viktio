// Illustrations for the diet choices. Same flat style and palette as /public/illustrations.
const G = '#244b40';
const C = '#f8eedb';
const S = '#66826a';
const Y = '#e9b65e';
const T = '#c77c59';
const line = { stroke: G, strokeWidth: 2.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export type DietArtKind = 'points' | 'carbs' | 'balanced' | 'protein' | 'no-fast' | 'window' | 'five-two';

function Shadow() {
  return <ellipse cx="32" cy="57" rx="20" ry="3.5" fill={G} opacity=".12" />;
}

function Points() {
  return <>
    <Shadow />
    {[42, 33, 24].map((y) => <g key={y}>
      <path d={`M14 ${y}v6c0 4 8 7 18 7s18-3 18-7v-6`} fill={T} {...line} />
      <ellipse cx="32" cy={y} rx="18" ry="7" fill={Y} {...line} />
    </g>)}
    <path d="M26 21.5l6 5.5 6-5.5" fill="none" {...line} />
  </>;
}

function Carbs({ level = 0 }: { level?: number }) {
  return <>
    <Shadow />
    <path d="M32 6c9 0 14 11 17 20 4 13-4 27-17 27S11 39 15 26C18 17 23 6 32 6Z" fill={S} {...line} />
    <path d="M32 14c6 0 9 8 11 14 3 9-3 18-11 18s-14-9-11-18c2-6 5-14 11-14Z" fill="#e6e2a6" />
    <circle cx="32" cy="35" r="7" fill={T} {...line} />
    <path d="M29 32q2-2 4-2" fill="none" stroke={C} strokeWidth="2" strokeLinecap="round" />
    {level > 0 && [0, 1, 2].map((i) => <circle key={i} cx={24 + i * 8} cy="60" r="2.6" fill={i < level ? Y : C} stroke={G} strokeWidth="1.6" />)}
  </>;
}

function Balanced() {
  return <>
    <Shadow />
    <circle cx="32" cy="31" r="24" fill={C} {...line} />
    <path d="M32 31V14a17 17 0 0 1 0 34Z" fill={S} />
    <path d="M32 31v17a17 17 0 0 1-17-17Z" fill={T} />
    <path d="M32 31H15a17 17 0 0 1 17-17Z" fill={Y} />
    <path d="M32 14v34M15 31h17" stroke={C} strokeWidth="2.5" />
    <circle cx="32" cy="31" r="17" fill="none" {...line} />
  </>;
}

function Protein() {
  return <>
    <Shadow />
    <g transform="rotate(32 44 32)">
      <rect x="41.5" y="36" width="5" height="14" fill={C} {...line} />
      <circle cx="41.5" cy="52" r="3.4" fill={C} {...line} />
      <circle cx="46.5" cy="52" r="3.4" fill={C} {...line} />
      <ellipse cx="44" cy="25" rx="11" ry="14" fill={T} {...line} />
      <path d="M38 19q3-5 8-5" fill="none" stroke={C} strokeWidth="2" strokeLinecap="round" />
    </g>
    <path d="M22 16c7 0 13 12 13 22a13 13 0 0 1-26 0c0-10 6-22 13-22Z" fill={C} {...line} />
    <path d="M16 31q1-6 5-9" fill="none" stroke={Y} strokeWidth="2.5" strokeLinecap="round" />
  </>;
}

function NoFast() {
  return <>
    <Shadow />
    <circle cx="32" cy="31" r="17" fill={C} {...line} />
    <circle cx="32" cy="31" r="11" fill="none" stroke={S} strokeWidth="2.5" />
    <path d="M9 13v10q0 4 3 4v24M12 13v10M15 13v10q0 4-3 4" fill="none" {...line} />
    <path d="M53 51V13q-6 5-6 18h6" fill={C} {...line} />
  </>;
}

const polar = (hour: number, r: number) => {
  const a = (hour / 24) * 2 * Math.PI - Math.PI / 2;
  return `${(32 + r * Math.cos(a)).toFixed(2)} ${(31 + r * Math.sin(a)).toFixed(2)}`;
};

function Window({ hours = 8 }: { hours?: number }) {
  const start = 10;
  const end = start + hours;
  return <>
    <Shadow />
    <circle cx="32" cy="31" r="24" fill={C} {...line} />
    <path d={`M32 31L${polar(start, 19)}A19 19 0 0 1 ${polar(end, 19)}Z`} fill={Y} />
    <circle cx="32" cy="31" r="19" fill="none" stroke={S} strokeWidth="1.5" strokeDasharray="1.5 4.4" />
    <path d={`M32 31L${polar(start + hours * 0.65, 14)}M32 31L${polar(start + 1, 10)}`} fill="none" {...line} strokeWidth={3} />
    <circle cx="32" cy="31" r="2.8" fill={G} />
  </>;
}

function FiveTwo() {
  const marked = [1, 4];
  return <>
    <Shadow />
    <rect x="9" y="12" width="46" height="42" rx="7" fill={C} {...line} />
    <path d="M9 19a7 7 0 0 1 7-7h32a7 7 0 0 1 7 7v4H9Z" fill={S} {...line} />
    <path d="M20 8v8M44 8v8" fill="none" {...line} strokeWidth={3} />
    {Array.from({ length: 7 }, (_, i) => {
      const x = 14 + (i % 4) * 10;
      const y = i < 4 ? 29 : 41;
      return <rect key={i} x={x} y={y} width="7" height="7" rx="2" fill={marked.includes(i) ? Y : '#dfe5d4'} stroke={marked.includes(i) ? G : 'none'} strokeWidth="1.6" />;
    })}
  </>;
}

export function DietArt({ kind, level, hours, className = 'size-16' }: { kind: DietArtKind; level?: number; hours?: number; className?: string }) {
  return <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={className}>
    {kind === 'points' && <Points />}
    {kind === 'carbs' && <Carbs level={level} />}
    {kind === 'balanced' && <Balanced />}
    {kind === 'protein' && <Protein />}
    {kind === 'no-fast' && <NoFast />}
    {kind === 'window' && <Window hours={hours} />}
    {kind === 'five-two' && <FiveTwo />}
  </svg>;
}
