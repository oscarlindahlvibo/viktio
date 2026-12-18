import styles from './missions.module.css';
import type { AlarmMission } from '@/lib/alarm/contract';

const outline = { stroke: '#244b40', strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export function MissionArt({ kind }: { kind: AlarmMission['kind'] }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={styles.illustration}>
      <ellipse cx="32" cy="56" rx="20" ry="3" fill="#244b40" opacity=".14" />
      {kind === 'photo' && <>
        <path d="M12 20h11l4-7h12l4 7h9a4 4 0 0 1 4 4v23a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V24a4 4 0 0 1 4-4Z" fill="#e9b65e" {...outline} />
        <circle cx="32" cy="35" r="11" fill="#66826a" {...outline} />
        <circle cx="32" cy="35" r="5.5" fill="#f8eedb" {...outline} />
        <path d="M46 26h4" {...outline} />
      </>}
      {kind === 'barcode' && <>
        <path d="M17 15h30l6 10v26H11V25Z" fill="#c77c59" {...outline} />
        <path d="M11 25h42l-6-10H17Z" fill="#e9b65e" {...outline} />
        <rect x="17" y="30" width="30" height="16" rx="3" fill="#f8eedb" {...outline} />
        <path d="M23 34v8m5-8v8m5-8v8m7-8v8" {...outline} />
      </>}
      {kind === 'math' && <>
        <rect x="15" y="9" width="34" height="44" rx="6" fill="#66826a" {...outline} />
        <rect x="21" y="15" width="22" height="10" rx="2" fill="#f8eedb" {...outline} />
        <path d="M22 33h8m-4-4v8m10-4h6m-20 9h8m6 0h6m-6 4h6" fill="none" stroke="#f8eedb" strokeWidth="2.5" strokeLinecap="round" />
      </>}
      {kind === 'shake' && <>
        <g transform="rotate(15 32 32)">
          <rect x="20" y="9" width="24" height="44" rx="5" fill="#66826a" {...outline} />
          <rect x="24" y="15" width="16" height="30" rx="2" fill="#f8eedb" {...outline} />
          <path d="M28 34l4-9 4 9Z" fill="#e9b65e" {...outline} />
        </g>
        <path d="M12 17q-6 5-6 12m46 4q6-5 6-12M10 44l-4 4m44-2-2 7" fill="none" {...outline} />
      </>}
      {kind === 'none' && <path d="M15 30h34M32 13v34" fill="none" {...outline} transform="rotate(45 32 30)" />}
    </svg>
  );
}
