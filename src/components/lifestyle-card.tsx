import { ProactiveCoach } from '@/components/coach/coach-card';
import { ChevronRight, Droplets, Minus, Plus } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { GLASS_ML } from '@/lib/lifestyle';
import { useLifestyle } from '@/hooks/use-lifestyle';
import { RoutineList } from '@/components/routines/routine-list';
import { Button } from '@/components/ui/button';

interface Props {
  date: string;
  pointsUsed?: number;
  pointsBudget?: number;
  foodLogged?: boolean;
  activeMinutes?: number;
}

export function LifestyleCard({ date, foodLogged = false }: Props) {
  const life = useLifestyle(date);
  const water = life.checkin.water_ml ?? 0;
  return (
    <>
      {!life.loading && !life.failed && <ProactiveCoach date={date} />}
      <div className="rounded-3xl bg-card text-card-foreground shadow-card p-4 mb-4 space-y-3">
        <Link href={`/app/livsstil?date=${date}`} className="flex min-h-11 items-center justify-between font-semibold">
          Mina rutiner <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </Link>
        <RoutineList life={life} foodLogged={foodLogged} />
        <div className="flex items-center gap-2">
          <Droplets className="h-4 w-4 text-muted-foreground" aria-hidden />
          <span className="mr-auto text-sm">Vatten · {water / GLASS_ML} glas</span>
          <Button variant="outline" size="icon" className="size-11" aria-label="Ta bort ett glas vatten"
            disabled={life.loading || life.saving || water === 0} onClick={() => life.updateCheckin({ water_ml: Math.max(water - GLASS_ML, 0) })}>
            <Minus className="size-4" />
          </Button>
          <Button variant="outline" size="icon" className="size-11" aria-label="Lägg till ett glas vatten"
            disabled={life.loading || life.saving} onClick={() => life.updateCheckin({ water_ml: water + GLASS_ML })}>
            <Plus className="size-4" />
          </Button>
        </div>
      </div>
    </>
  );
}
