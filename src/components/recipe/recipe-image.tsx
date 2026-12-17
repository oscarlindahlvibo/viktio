import { useState } from 'react';
import { Utensils } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import type { CatalogRecipe } from './recipe-variants';

type Props = {
  recipe: CatalogRecipe;
  classic?: CatalogRecipe;
  className: string;
  lazy?: boolean;
};

function getSources(recipe: CatalogRecipe, classic?: CatalogRecipe) {
  const slug = classic?.slug ?? recipe.slug;
  const stored = slug && supabase.storage.from('media').getPublicUrl(`recipes/${slug}.webp`).data.publicUrl;
  return [...new Set([stored, recipe.image_url, classic?.image_url].filter((src): src is string => Boolean(src)))];
}

function RecipeImageContent({ sources, lazy }: { sources: string[]; lazy: boolean }) {
  const [index, setIndex] = useState(0);
  const src = sources[index];

  return (
    <>
      <Utensils className="h-9 w-9 stroke-[1.25] text-muted-foreground" aria-hidden="true" />
      {src && (
        <img key={src} src={src} alt="" loading={lazy ? 'lazy' : 'eager'} decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setIndex(index + 1)} />
      )}
    </>
  );
}

export function RecipeImage({ recipe, classic, className, lazy = false }: Props) {
  const sources = getSources(recipe, classic);
  return (
    <div className={`relative grid place-items-center overflow-hidden bg-muted ${className}`}>
      <RecipeImageContent key={JSON.stringify(sources)} sources={sources} lazy={lazy} />
    </div>
  );
}
