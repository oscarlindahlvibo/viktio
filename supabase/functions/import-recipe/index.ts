import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json, readParams } from '../_shared/http.ts';
import { checkedUrl, fetchRecipeHtml, extractRecipe, parseServings, recipeInstructions, completeRecipeImport, ImportError } from '../_shared/recipe-import.ts';
import { matchRecipe } from '../_shared/ingredients.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const body = await readParams(req);
    const url = body.url;
    const searchQuery = body.query;
    const authHeader = req.headers.get('Authorization') ?? '';

    if (searchQuery && !url) {
      return json({ error: 'Import från Köket är pausad.' }, { status: 403 });
    }

    if (!url) {
      return json({ error: 'URL eller sökord krävs' }, { status: 400 });
    }

    return await importRecipeFromUrl(url, authHeader);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Okänt fel' }, { status: err instanceof ImportError ? err.status : 500 });
  }
});
async function importRecipeFromUrl(url: string, authHeader: string) {
  checkedUrl(url);
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user } } = await supabase.auth.getUser(authHeader.replace('Bearer ', ''));
  if (!user) {
    return json({ error: 'Inte inloggad' }, { status: 401 });
  }

  const parsedUrl = checkedUrl(url);
  const html = await fetchRecipeHtml(url, async (hostname) => {
    const results = await Promise.allSettled([
      Deno.resolveDns(hostname, 'A'), Deno.resolveDns(hostname, 'AAAA'),
    ]);
    return results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
  });
  const recipeData = extractRecipe(html);
  if (!recipeData) return json({ error: 'Hittade inget Schema.org-recept på sidan' }, { status: 422 });

  const name = typeof recipeData.name === 'string' ? recipeData.name : 'Importerat recept';
  const image = Array.isArray(recipeData.image)
    ? recipeData.image[0]
    : recipeData.image;
  const imageUrl =
    typeof image === 'string'
      ? image
      : (image as { url?: string } | undefined)?.url || null;
  const servings = parseServings(recipeData.recipeYield);
  const ingredients = Array.isArray(recipeData.recipeIngredient)
    ? recipeData.recipeIngredient.filter((v): v is string => typeof v === 'string') : [];
  const instructions = recipeInstructions(recipeData.recipeInstructions);
  const author =
    typeof recipeData.author === 'string'
      ? recipeData.author
      : (recipeData.author as { name?: string } | undefined)?.name || null;
  const prepTime = parseISODuration(typeof recipeData.prepTime === 'string' ? recipeData.prepTime : undefined);
  const cookTime = parseISODuration(typeof recipeData.cookTime === 'string' ? recipeData.cookTime : undefined);

  let sourceName = parsedUrl.hostname.replace('www.', '');
  if (sourceName.includes('ica')) sourceName = 'ICA';
  else if (sourceName.includes('coop')) sourceName = 'Coop';
  else if (sourceName.includes('citygross')) sourceName = 'City Gross';

  // Recipe sources and matching are shared data written with the service role.
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: source, error: sourceError } = await admin
    .from('recipe_sources')
    .select('id')
    .ilike('slug', sourceName.toLowerCase().replace(/\s+/g, '_'))
    .maybeSingle();

  if (sourceError) throw new ImportError('Kunde inte läsa receptkälla', 500);
  let sourceId = source?.id;
  if (!sourceId) {
    const { data: newSource, error: newSourceError } = await admin
      .from('recipe_sources')
      .insert({
        name: sourceName,
        slug: sourceName.toLowerCase().replace(/\s+/g, '_'),
      })
      .select('id')
      .single();
    if (newSourceError || !newSource) throw new ImportError('Kunde inte spara receptkälla', 500);
    sourceId = newSource.id;
  }

  const { data: recipe, error: recipeError } = await supabase
    .from('recipes')
    .insert({
      name,
      image_url: imageUrl,
      prep_time_min: prepTime,
      cook_time_min: cookTime,
      servings,
      source_id: sourceId,
      source_url: url,
      source_name: sourceName,
      author,
      instructions: instructions || null,
      tags: ['imported'],
      meal_type: 'any',
      status: 'imported',
      created_by: user.id,
      visibility: 'private',
    })
    .select('id')
    .single();

  if (recipeError || !recipe) {
    return json(
      { error: 'Kunde inte spara recept' },
      { status: 500 },
    );
  }

  await completeRecipeImport(async () => {
    if (ingredients.length) {
      const { error } = await supabase.from('recipe_ingredients').insert(
        ingredients.map((ing) => ({ recipe_id: recipe.id, raw_text: ing, confidence: 'unmatched' })),
      );
      if (error) throw new ImportError('Kunde inte spara ingredienser', 500);
    }
    await matchRecipe(admin, recipe.id);
  }, async () => {
    const { error } = await admin.from('recipes').delete().eq('id', recipe.id);
    if (error) throw error;
  });

  return json({ id: recipe.id, name });
}

function parseISODuration(iso?: string): number | null {
  if (!iso) return null;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
  if (!match) return null;
  const hours = parseInt(match[1] || '0');
  const minutes = parseInt(match[2] || '0');
  return hours * 60 + minutes || null;
}
