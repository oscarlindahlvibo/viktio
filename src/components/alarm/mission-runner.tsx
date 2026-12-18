// Placeholder owned by v6-k2 (missions). Replaced with the real mission flow.
import type { MissionRunnerProps } from '@/lib/alarm/contract';
import { Button } from '@/components/ui/button';

export function MissionRunner({ onComplete }: MissionRunnerProps) {
  return <Button className="min-h-14 w-full rounded-2xl" onClick={onComplete}>Stäng av</Button>;
}
