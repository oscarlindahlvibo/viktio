import { toast } from 'sonner';
import { deleteFoodLogRows } from '@/lib/food-log';

export const FOOD_LOG_CHANGED = 'viktio:food-log-changed';

export function showFoodLogUndo(message: string, userId: string, ids: string[]) {
  if (ids.length) window.dispatchEvent(new Event(FOOD_LOG_CHANGED));
  toast.success(message, ids.length ? {
    duration: 8000,
    action: {
      label: 'Ångra',
      onClick: async () => {
        try {
          await deleteFoodLogRows(userId, ids);
          window.dispatchEvent(new Event(FOOD_LOG_CHANGED));
          toast.success('Ångrat');
        } catch {
          toast.error('Kunde inte ångra');
        }
      },
    },
  } : undefined);
}
