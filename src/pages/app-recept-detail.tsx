import { IngredientCorrection } from '@/components/recipe/ingredient-correction';
import { getRecipePointsForUser } from '@/lib/api';
import type { PersonalRecipePoints } from '@/lib/types';

import { usePointsPause } from '@/components/safety/use-points-pause';
import { FavoriteButton, useFoodFavorites } from '@/components/food/favorites';
import { useState, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import type { RecipeIngredient } from '@/lib/types';
import { RecipeImage } from '@/components/recipe/recipe-image';
import { isLighterVariant, pointsPerPortion, variantComparison, type CatalogRecipe } from '@/components/recipe/recipe-variants';
import { formatPoints } from '@/lib/points';
import { ChevronLeft, Clock, Users, Flame, AlertTriangle, ExternalLink, Plus, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { MEALS, formatLogContext, readLogContext, recipeLogAmounts, withLogContext } from '@/lib/log-context';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import type { MealType } from '@/lib/types';

// Mirrors isHeading in supabase/functions/_shared/ingredients.ts, which the matcher uses.
function isSectionHeading(raw: string) {
  const t = raw.trim();
  return !/\d|[½¼¾⅓⅔]/.test(t) && /^[A-ZÅÄÖ]/.test(t) && t.split(/\s+/).length <= 4 && !t.includes(',');
}

export default function RecipeDetailPage() {
  const { id } = useParams();
  return <RecipeDetail key={id} recipeId={id} />;
}

function RecipeDetail({ recipeId }: { recipeId: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const { pointsPaused } = usePointsPause();
  const favorites = useFoodFavorites();
  const [recipe, setRecipe] = useState<CatalogRecipe | null>(null);
  const [counterpart, setCounterpart] = useState<CatalogRecipe | null>(null);
  const [personal, setPersonal] = useState<PersonalRecipePoints | null>(null);
  const [personalError, setPersonalError] = useState(false);
  async function reloadPersonal() {
    try { setPersonal(await getRecipePointsForUser(recipeId)); setPersonalError(false); }
    catch { setPersonalError(true); throw new Error('Kunde inte läsa dina receptpoäng'); }
  }
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [servings, setServings] = useState(4);
  const [adding, setAdding] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [logPortions, setLogPortions] = useState(1);
  const context = readLogContext(useSearchParams());
  const [meal, setMeal] = useState(context.meal);
  const destination = { date: context.date, meal };

  useEffect(() => {
    let active = true;
    void Promise.all([
      supabase.from('recipes').select('*').eq('id', recipeId).maybeSingle(),
      supabase.from('recipe_ingredients').select('*, food:foods(name)').eq('recipe_id', recipeId),
    ]).then(async ([recipeResponse, ingredientResponse]) => {
      if (!active) return;
      const current = recipeResponse.data as CatalogRecipe | null;
      let other: CatalogRecipe | null = null;
      if (current?.variant_kind === 'lighter' && current.variant_of) {
        const { data } = await supabase.from('recipes').select('*').eq('id', current.variant_of).maybeSingle();
        const classic = data as CatalogRecipe | null;
        if (classic && isLighterVariant(current, classic)) other = classic;
      } else if (current && current.variant_kind !== 'lighter' && 'variant_of' in current) {
        const { data } = await supabase.from('recipes').select('*')
          .eq('variant_of', current.id).eq('variant_kind', 'lighter')
          .order('created_at', { ascending: false }).order('id').limit(1).maybeSingle();
        const lighter = data as CatalogRecipe | null;
        if (lighter && isLighterVariant(lighter, current)) other = lighter;
      }
      if (!active) return;
      setRecipe(current);
      setCounterpart(other);
      setServings(current?.servings ?? 1);
      setIngredients((ingredientResponse.data ?? []) as RecipeIngredient[]);
      setLoadError(Boolean(recipeResponse.error || ingredientResponse.error));
      setLoading(false);
    });
    return () => { active = false; };
  }, [recipeId]);

  useEffect(() => {
    let active = true;
    setPersonal(null);
    setPersonalError(false);
    if (user) void getRecipePointsForUser(recipeId).then(p => { if (active) { setPersonal(p); setPersonalError(false); } }).catch(() => { if (active) setPersonalError(true); });
    return () => { active = false; };
  }, [recipeId, user?.id]);

  const handleAddToDiary = async () => {
    if (!user || !recipe || adding) return;
    setAdding(true);
    try {
      const latest = await getRecipePointsForUser(recipeId);
      if (latest.total_points == null) throw new Error('Ofullständigt recept');
      if ([latest.kcal_per_serving, latest.protein_per_serving, latest.carbs_per_serving, latest.fat_per_serving, latest.fiber_per_serving].some(v => v == null)) throw new Error('Ofullständiga näringsvärden');
      const logRecipe = { ...recipe, total_points: latest.total_points,
        kcal_per_serving: latest.kcal_per_serving!, protein_per_serving: latest.protein_per_serving!,
        carbs_per_serving: latest.carbs_per_serving!, fat_per_serving: latest.fat_per_serving!, fiber_per_serving: latest.fiber_per_serving! };
      const { error } = await supabase.from('food_log').insert({
        user_id: user.id,
        recipe_id: recipeId,
        name: recipe.name,
        meal_type: destination.meal,
        unit: 'portioner',
        ...recipeLogAmounts(logRecipe, logPortions),
        engine_version_id: latest.engine_version_id,
        logged_at: destination.date,
      });
      if (error) throw error;
      toast.success(`${recipe.name} har lagts till`);
      router.push(withLogContext('/app', destination));
    } catch {
      toast.error('Kunde inte lägga till receptet i dagboken');
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen text-muted-foreground">Laddar...</div>;
  }

  if (loadError || !recipe) {
    return <div className="flex items-center justify-center min-h-screen text-muted-foreground">{loadError ? 'Kunde inte läsa receptet' : 'Recept hittades inte'}</div>;
  }

  const scalingFactor = servings / Math.max(recipe.servings, 1);
  const displayRecipe = personal?.total_points != null ? { ...recipe, total_points: personal.total_points } : recipe;
  const perPortion = recipeLogAmounts(displayRecipe, 1);
  const loggedAmounts = recipeLogAmounts(displayRecipe, logPortions);
  const displayedPoints = pointsPerPortion(displayRecipe);
  const pointsUnknown = displayedPoints === null || Boolean(user && (personal?.total_points == null || personalError));
  const hasUnmatched = personal ? personal.total_points == null : (recipe.unmatched_count ?? 0) > 0 || ingredients.some(
    (ingredient) => ingredient.confidence === 'unmatched'
      && (ingredient.food_id || !isSectionHeading(ingredient.raw_text ?? '')),
  );
  const ingredientWarning = hasUnmatched
    ? pointsPaused ? 'Några ingredienser kunde inte matchas.' : 'Några ingredienser kunde inte räknas. Poängen kan vara för låg.'
    : ingredients.some((ingredient) => ingredient.confidence === 'low' && !personal?.ingredients.find(i => i.id === ingredient.id)?.corrected)
      ? pointsPaused ? 'Vissa ingredienser bygger på uppskattningar.' : 'Poängen baseras delvis på uppskattade värden.'
      : null;
  const totalTime = (recipe.prep_time_min ?? 0) + (recipe.cook_time_min ?? 0);
  const selectedKind = recipe.variant_kind === 'lighter' ? 'lighter' : 'classic';
  const classic = selectedKind === 'classic' ? recipe : counterpart;
  const lighter = selectedKind === 'lighter' ? recipe : counterpart;
  const comparison = !pointsPaused && classic && lighter ? variantComparison(classic, lighter) : null;
  const lighterSummary = lighter?.lighter_summary?.trim() || classic?.lighter_summary?.trim();
  const steps = recipe.steps?.filter((step) => step.trim()) ?? [];

  return (
    <div className="mx-auto flex h-[calc(100dvh-var(--app-nav-offset))] w-full max-w-3xl flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="relative">
          <RecipeImage recipe={recipe} classic={classic ?? undefined} className="h-64 w-full md:h-96" />
          <button
            onClick={() => router.back()}
            aria-label="Tillbaka"
            className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))] grid h-11 w-11 place-items-center rounded-xl bg-surface text-foreground shadow-card"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          {recipe.source_name && recipe.source_name !== 'Viktio' && (
            <div className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] px-3 py-1.5 rounded-full bg-surface text-foreground shadow-card text-xs font-medium">
              {recipe.source_name}
            </div>
          )}
        </div>

        <div className="px-4 pt-6 md:px-6">
          <h1 className="mb-3 text-title font-semibold tracking-tight">{recipe.name}</h1>
          {!pointsPaused && (
            <p className="mb-3 inline-block rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-foreground">
              {pointsUnknown ? 'Okända poäng' : `${formatPoints(displayedPoints)} poäng per portion`}
            </p>
          )}
          {((classic && lighter) || lighterSummary) && (
            <section aria-label="Receptvarianter" className="mb-4 space-y-3 rounded-3xl bg-card p-4 shadow-card">
              {classic && lighter && <div role="group" aria-label="Välj variant" className="flex gap-1 rounded-xl bg-muted p-1">
                {([
                  { kind: 'lighter', label: 'Lättare', variant: lighter },
                  { kind: 'classic', label: 'Klassisk', variant: classic },
                ] as const).map(({ kind, label, variant }) => (
                  <button key={kind} type="button" aria-pressed={kind === selectedKind} disabled={adding}
                    className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-medium ${kind === selectedKind
                      ? 'bg-surface text-brand shadow-sm' : 'text-muted-foreground'}`}
                    onClick={() => {
                      if (variant.id !== recipeId) router.replace(withLogContext(`/app/recept/${variant.id}`, context));
                    }}>
                    {label}
                  </button>
                ))}
              </div>}
              {comparison && <p className="text-sm font-medium">{comparison}{user && <span className="block text-xs font-normal text-muted-foreground">Receptens grundvärden</span>}</p>}
              {lighterSummary && <p className="text-sm text-muted-foreground">{lighterSummary}</p>}
            </section>
          )}
          {/* Meta info */}
          <div className="mb-4 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <FavoriteButton favorites={favorites} target={{ column: 'recipe_id', id: recipe.id }} name={recipe.name} />
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {totalTime > 0 ? `${totalTime} min` : 'Tid saknas'}
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              {recipe.servings} portioner
            </span>
            <span className="flex items-center gap-1">
              <Flame className="h-4 w-4" />
              {personal?.kcal_per_serving == null && user ? '–' : Math.round(personal?.kcal_per_serving ?? recipe.kcal_per_serving)} kcal/portion
            </span>
          </div>

          {/* Tags */}
          {recipe.tags && recipe.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {recipe.tags.map((tag) => (
                <span key={tag} className="px-2 py-1 rounded-full bg-muted text-xs font-medium">
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Servings adjuster */}
          <div className="rounded-3xl bg-card shadow-card p-4 mb-4">
            <div className="flex items-center justify-between mb-3">
              <span className="font-semibold">Portioner i receptet</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  aria-label="Minska antalet portioner i receptet"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted tap-scale"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-xl font-bold w-8 text-center">{servings.toLocaleString('sv-SE')}</span>
                <button
                  onClick={() => setServings((s) => s + 1)}
                  aria-label="Öka antalet portioner i receptet"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted tap-scale"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <p className="mb-2 text-sm text-muted-foreground">Näringsvärden per portion</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-muted p-2">
                <p className="text-xs text-muted-foreground">kcal</p>
                <p className="font-bold">{personal?.kcal_per_serving == null && user ? '–' : Math.round(personal?.kcal_per_serving ?? perPortion.kcal)}</p>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <p className="text-xs text-muted-foreground">protein</p>
                <p className="font-bold">{personal?.protein_per_serving == null && user ? '–' : Math.round(personal?.protein_per_serving ?? perPortion.protein_g)} g</p>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <p className="text-xs text-muted-foreground">fett</p>
                <p className="font-bold">{personal?.fat_per_serving == null && user ? '–' : Math.round(personal?.fat_per_serving ?? perPortion.fat_g)} g</p>
              </div>
            </div>
          </div>

          {/* Ingredients */}
          <div className="mb-4">
            <h2 className="text-lg font-bold mb-3">Ingredienser</h2>
            <div className="space-y-2">
              {ingredients.map((ing) => {
                const chosen = personal?.ingredients.find(i => i.id === ing.id);
                const scaledWeight = (chosen?.weight_g ?? ing.weight_g ?? 0) * scalingFactor;
                const scaledPoints = chosen ? chosen.points == null ? null : chosen.points * scalingFactor : ing.points * scalingFactor;
                if (!(chosen?.food_id ?? ing.food_id) && isSectionHeading(ing.raw_text ?? '')) {
                  return (
                    <h3 key={ing.id} className="pt-3 text-sm font-semibold text-muted-foreground">
                      {ing.raw_text}
                    </h3>
                  );
                }
                return (
                  <div
                    key={ing.id}
                    className="flex flex-wrap items-center justify-between p-3 rounded-xl bg-card border border-border"
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium">{ing.raw_text || 'Okänd ingrediens'}</p>
                      <p className="text-xs text-muted-foreground">Vald vara: {chosen?.food_name ?? ing.food?.name ?? 'Ingen matchning'}{chosen?.corrected ? ' • Din rättning' : ''}</p>
                      <p className="text-xs text-muted-foreground">
                        {scaledWeight > 0 ? `${Math.round(scaledWeight)} g` : 'Räknas inte'}
                        {ing.confidence === 'low' && !chosen?.corrected && ' • Kontrollera ingrediens'}
                        {ing.confidence === 'unmatched' && !chosen?.food_id && ' • Hittades inte'}
                      </p>
                    </div>
                    {!pointsPaused && <span className="text-sm font-semibold">{formatPoints(scaledPoints)}</span>}
                    {user && (recipe.visibility === 'public' || recipe.created_by === user.id) && <IngredientCorrection
                      ingredientId={ing.id} foodId={chosen?.food_id ?? ing.food_id}
                      weightG={chosen?.weight_g ?? ing.weight_g} onSaved={reloadPersonal} />}
                  </div>
                );
              })}
            </div>
            {ingredientWarning && (
              <div className="mt-3 rounded-xl bg-warning/10 p-3 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-warning flex-shrink-0" />
                <span className="text-xs text-warning">
                  {ingredientWarning}
                </span>
              </div>
            )}
          </div>

          {/* Instructions */}
          {(steps.length > 0 || recipe.instructions) && (
            <section className="mb-4">
              <h2 className="mb-3 text-lg font-bold">Tillagning</h2>
              {steps.length > 0 ? (
                <ol className="list-decimal space-y-3 rounded-3xl bg-card py-4 pl-10 pr-4 text-sm shadow-card marker:font-semibold marker:text-brand">
                  {steps.map((step, index) => <li key={index} className="pl-1">{step}</li>)}
                </ol>
              ) : (
                <p className="whitespace-pre-line text-sm text-muted-foreground">{recipe.instructions}</p>
              )}
            </section>
          )}

          {/* External source link */}
          {recipe.source_url && recipe.source_name && recipe.source_name !== 'Viktio' && (
            <a
              href={recipe.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 p-3 rounded-xl bg-brand-soft text-foreground text-sm font-medium mb-4"
            >
              <ExternalLink className="h-4 w-4" />
              Visa tillagning hos {recipe.source_name}
            </a>
          )}

        </div>
      </div>

      <div className="shrink-0 border-t border-border bg-background px-4 py-2">
        <Sheet open={showLog} onOpenChange={(open) => {
          if (adding) return;
          if (open) {
            setLogPortions(1);
            setMeal(context.meal);
          }
          setShowLog(open);
        }}>
          <SheetTrigger asChild>
            <Button className="w-full rounded-2xl py-3">
              <Plus className="mr-2 h-5 w-5" />
              Lägg till i dagbok
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="mx-auto max-h-[90dvh] max-w-md overflow-y-auto rounded-t-3xl pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <SheetTitle className="pr-10">Lägg till i dagbok</SheetTitle>
            <SheetDescription className="mt-2">{recipe.name}</SheetDescription>
            <p className="mb-1 mt-4 text-sm font-medium">Antal portioner du åt</p>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" aria-label="Minska loggningen med en halv portion"
                disabled={logPortions <= 0.5 || adding}
                onClick={() => setLogPortions((portions) => portions - 0.5)}>
                <Minus className="h-5 w-5" />
              </Button>
              <output className="w-12 text-center font-semibold">{logPortions.toLocaleString('sv-SE')}</output>
              <Button variant="outline" size="icon" aria-label="Öka loggningen med en halv portion"
                disabled={adding} onClick={() => setLogPortions((portions) => portions + 0.5)}>
                <Plus className="h-5 w-5" />
              </Button>
            </div>
            <label className="mb-4 mt-4 block text-sm font-medium">
              Måltid
              <select value={meal} disabled={adding} onChange={(event) => setMeal(event.target.value as MealType)}
                className="mt-1 block min-h-[44px] w-full rounded-xl border bg-background px-3">
                {Object.entries(MEALS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            {personalError && <p className="text-sm text-warning">Kunde inte läsa dina receptpoäng. Försök igen senare.</p>}
            {ingredientWarning && <p className="mb-3 text-sm text-warning">{ingredientWarning}</p>}
            <p className="font-medium">{formatLogContext(destination)}</p>
            {!pointsPaused && <p className="mb-4" aria-live="polite">{formatPoints(pointsUnknown ? null : loggedAmounts.points)} poäng</p>}
            <Button onClick={handleAddToDiary} disabled={adding || pointsUnknown} className="w-full rounded-2xl">
              {adding ? 'Sparar…' : 'Spara i dagboken'}
            </Button>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
