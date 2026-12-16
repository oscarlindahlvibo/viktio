import { createClient } from 'npm:@supabase/supabase-js@2';
import { createFoodSearchHandler } from '../_shared/food-search-handler.ts';

Deno.serve(createFoodSearchHandler(async (query, authorization) => {
  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(authorization ? { global: { headers: { Authorization: authorization } } } : {}),
  });
  const { data, error } = await client.rpc('search_foods', { p_query: query, p_limit: 30 });
  if (error) throw new Error('Kunde inte söka i livsmedelsdatabasen.');
  return data || [];
}));
