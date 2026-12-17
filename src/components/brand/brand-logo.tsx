import { cn } from '@/lib/utils';

/** Original outlined wordmark and open V, drawn as paths so no font is required. */
export function BrandLogo({ symbolOnly = false, className }: { symbolOnly?: boolean; className?: string }) {
  return (
    <svg role="img" aria-label="Viktio" viewBox={symbolOnly ? '0 0 64 64' : '0 0 258 66'}
      className={cn(symbolOnly ? 'h-8 w-8' : 'h-9 w-auto', className)} fill="currentColor">
      <g transform={symbolOnly ? undefined : 'translate(0 1)'}>
        <path d="M8 13c8-3 13 0 16 8l10 27c-5 5-10 3-13-3L8 13Z" />
        <path d="M37 20c4-8 10-10 19-7L39 49c-2 4-6 5-10 2l8-31Z" />
      </g>
      {!symbolOnly && <g transform="translate(78 5)">
        <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
          <path d="m4 8 15 39L34 8M49 23v24M66 7v40m1-12 15-12M70 32l14 15M101 12v27q0 10 11 7M94 23h18M128 23v24M157 22c-17 0-17 26 0 26s17-26 0-26Z" />
        </g>
        <circle cx="49" cy="10" r="3.5" /><circle cx="128" cy="10" r="3.5" />
      </g>}
    </svg>
  );
}
