// Placeholder owned by v6-k2 (missions). Replaced with mission choice and reference capture.
import type { MissionSetupProps } from '@/lib/alarm/contract';

export function MissionSetup({ value }: MissionSetupProps) {
  return <p className="text-sm text-muted-foreground">Uppdrag: {value.kind === 'none' ? 'inget' : value.kind}</p>;
}
