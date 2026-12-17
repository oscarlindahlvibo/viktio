import { useGoals } from '@/hooks/use-daily-data';
import { useAuth } from '@/components/providers/auth-provider';
import { dietSettings, effectiveDiet, type DietProfile } from '@/lib/diet';
export function useDiet() {
  const { goal, loading } = useGoals();
  const { profile, user } = useAuth();
  const currentGoal = goal?.user_id === user?.id ? goal : null;
  return { goal: currentGoal, loading, settings: effectiveDiet(dietSettings(currentGoal), profile as DietProfile | null) };
}
