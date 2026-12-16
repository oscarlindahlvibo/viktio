import { useState } from 'react';
import { useAuth } from '@/components/providers/auth-provider';
import { supabase } from '@/lib/supabase/client';
import { ageBlockReason, goalPolicy, type PauseReason } from '@/lib/safety';
import { computeGoals, saveGoals } from '@/lib/goals';

export function usePointsPause() {
  const { profile, user, refreshProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const saved = profile && profile.id === user?.id
    ? profile as (typeof profile & { points_paused?: boolean; pause_reason?: PauseReason })
    : null;
  const today = new Date();
  const ageReason = ageBlockReason(saved?.date_of_birth, today);
  const policy = goalPolicy({
    dateOfBirth: saved?.date_of_birth,
    heightCm: saved?.height_cm,
    weightKg: saved?.current_weight_kg,
    targetWeightKg: saved?.target_weight_kg,
    sex: saved?.sex,
    activity: saved?.activity_level ?? 'moderate',
    today,
  });
  const pointsPaused = !policy.allowed || !saved || saved.points_paused !== false;

  async function setPaused(paused: boolean) {
    if (!saved || saving || (!paused && !policy.allowed)) return;
    setSaving(true);
    try {
      if (!paused) {
        const goals = computeGoals({
          dateOfBirth: saved.date_of_birth ?? '',
          heightCm: saved.height_cm ?? 0,
          weightKg: saved.current_weight_kg ?? 0,
          targetWeightKg: saved.target_weight_kg,
          sex: saved.sex ?? 'other',
          activityLevel: saved.activity_level ?? 'moderate',
          pace: saved.weight_loss_pace ?? 'moderate',
        });
        if (!goals) return;
        await saveGoals(saved.id, goals);
      }
      const { error } = await supabase.from('profiles')
        .update({ points_paused: paused, pause_reason: paused ? 'user' : null })
        .eq('id', saved.id)
        .select('id')
        .single();
      if (error) throw error;
      await refreshProfile();
    } finally {
      setSaving(false);
    }
  }

  return { pointsPaused, pauseReason: saved?.pause_reason, policy, ageReason, saving, setPaused, ready: !!saved && saved.points_paused !== undefined };
}
