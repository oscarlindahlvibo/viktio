import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { GOAL_BLOCK_TEXT } from '@/lib/safety';
import type { usePointsPause } from './use-points-pause';

export function PointsPauseControl({ pause }: { pause: ReturnType<typeof usePointsPause> }) {
  const { pointsPaused, policy, saving, ready, setPaused } = pause;

  return (
    <div className="my-4 space-y-2 text-sm text-muted-foreground">
      {pointsPaused && <p>Poängen är pausade. Du kan fortfarande skriva upp vad du äter om du vill.</p>}
      {ready && policy.reason && <p>{GOAL_BLOCK_TEXT[policy.reason]}</p>}
      {ready && policy.allowed && (
        <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => {
          void setPaused(!pointsPaused).catch(() => toast.error('Kunde inte ändra pausläget. Försök igen.'));
        }}>
          {pointsPaused ? 'Återuppta poäng' : 'Pausa poäng'}
        </Button>
      )}
    </div>
  );
}
