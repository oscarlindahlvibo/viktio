import { supabase } from '@/lib/supabase/client';
import { callFunction } from '@/lib/api';
import { toLocalDate } from '@/lib/dates';
import { starterWeek, STARTER_KEY, type StarterEnrollment } from '@/lib/starter-program';

export const PRIVACY_POLICY_VERSION = '2026-10-29';

// Child rows are included through their owner table's foreign-key relationship.
// All profile, check-in and program columns are exported, including routine choices,
// daily completion, and the current Kom igång week and postponed date.
export const PERSONAL_TABLES = [
  { table: 'profiles', owner: 'id' },
  { table: 'user_goals', owner: 'user_id' },
  { table: 'weight_entries', owner: 'user_id' },
  { table: 'measurements', owner: 'user_id' },
  { table: 'body_measurements', owner: 'user_id' },
  { table: 'food_log', owner: 'user_id' },
  { table: 'activity_log', owner: 'user_id' },
  { table: 'saved_meals', owner: 'user_id', children: ['saved_meal_items'] },
  { table: 'user_recipes', owner: 'user_id' },
  { table: 'workouts', owner: 'user_id' },
  { table: 'workout_sessions', owner: 'user_id' },
  { table: 'meal_plans', owner: 'user_id', children: ['meal_plan_items'] },
  { table: 'shopping_lists', owner: 'user_id', children: ['shopping_list_items'] },
  { table: 'ingredient_mappings', owner: 'user_id' },
  { table: 'sleep_sessions', owner: 'user_id' },
  { table: 'daily_checkins', owner: 'user_id' },
  { table: 'habits', owner: 'user_id' },
  { table: 'habit_logs', owner: 'user_id' },
  { table: 'training_sessions', owner: 'user_id' },
  { table: 'outdoor_sessions', owner: 'user_id' },
  { table: 'training_sets', owner: 'user_id' },
  { table: 'training_programs', owner: 'user_id', order: 'user_id' },
  { table: 'food_favorites', owner: 'user_id', order: 'created_at' },
  { table: 'food_log_copy_requests', owner: 'user_id', order: 'copied_at' },
  { table: 'coach_plans', owner: 'user_id' },
  { table: 'coach_reflections', owner: 'user_id' },
  { table: 'coach_feedback', owner: 'user_id' },
  { table: 'coach_impressions', owner: 'user_id' },
  { table: 'app_admins', owner: 'user_id', order: 'user_id' },
  { table: 'foods', owner: 'created_by', exportKey: 'my_foods', children: ['food_nutrition', 'food_servings'] },
  { table: 'recipes', owner: 'created_by', exportKey: 'my_recipes', children: ['recipe_ingredients'] },
];

export async function collectMyData(userId: string, email?: string) {
  const data: Record<string, unknown> = { exported_at: new Date().toISOString(), email };
  const pageSize = 500;
  for (const { table, owner, children = [], order = 'id', exportKey = table } of PERSONAL_TABLES) {
    const columns = ['*', ...children.map((child) => `${child}(*)`)].join(',');
    const rows: unknown[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const { data: page, error } = await supabase.from(table).select(columns).eq(owner, userId)
        .order(order).range(offset, offset + pageSize - 1);
      if (error) throw error;
      rows.push(...page);
      if (page.length < pageSize) break;
    }
    data[exportKey] = rows;
  }
  const programs = data.training_programs as (StarterEnrollment & { program_key: string })[];
  const starter = programs.find((program) => program.program_key === STARTER_KEY);
  const status = starter && starterWeek(starter, toLocalDate());
  data.kom_igang = status ? {
    week: status.week + 1,
    completed_sessions_this_week: status.slot,
    completed_program: status.week === 3 && status.requiredDone,
    deferred_until: status.deferredUntil,
  } : null;
  return data;
}

export async function exportMyData(userId: string, email?: string) {
  const data = await collectMyData(userId, email);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const file = new File([blob], `viktio-data-${toLocalDate()}.json`, { type: 'application/json' });
  // The native apps' web views can't download blobs, so hand the file to the share sheet there.
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: 'Min Viktio-data' });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  URL.revokeObjectURL(url);
}

export async function deleteMyAccount() {
  await callFunction<{ deleted: boolean }>('delete-account', {});
  await supabase.auth.signOut();
}
