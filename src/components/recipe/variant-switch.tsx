import { Leaf, UtensilsCrossed } from 'lucide-react';
import { formatPoints } from '@/lib/points';
import { pointsPerPortion, type CatalogRecipe } from './recipe-variants';

type Kind = 'classic' | 'lighter';

/** Two large tabs, each showing its own points and kcal, so the versions can be compared at a glance. */
export function VariantSwitch({ classic, lighter, selected, pointsPaused, disabled, onSelect }: {
  classic: CatalogRecipe;
  lighter: CatalogRecipe;
  selected: Kind;
  pointsPaused: boolean;
  disabled?: boolean;
  onSelect: (recipe: CatalogRecipe) => void;
}) {
  const options = [
    { kind: 'classic' as const, label: 'Original', Icon: UtensilsCrossed, recipe: classic },
    { kind: 'lighter' as const, label: 'Nyttigare', Icon: Leaf, recipe: lighter },
  ];
  return (
    <div role="radiogroup" aria-label="Välj version av receptet" className="grid grid-cols-2 gap-2">
      {options.map(({ kind, label, Icon, recipe }) => {
        const active = kind === selected;
        const points = pointsPerPortion(recipe);
        return (
          <button key={kind} type="button" role="radio" aria-checked={active} disabled={disabled}
            onClick={() => { if (!active) onSelect(recipe); }}
            className={`flex min-h-[4.5rem] flex-col items-start justify-center gap-0.5 rounded-2xl border-2 px-4 py-3 text-left transition-colors ${active
              ? kind === 'lighter' ? 'border-brand bg-brand-soft' : 'border-foreground bg-surface'
              : 'border-border bg-card text-muted-foreground hover:bg-surface'}`}>
            <span className={`flex items-center gap-1.5 text-sm font-semibold ${active ? 'text-foreground' : ''}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </span>
            <span className="text-xs">
              {!pointsPaused && <><span className={`font-semibold ${active ? 'text-foreground' : ''}`}>
                {points === null ? '–' : formatPoints(points)} poäng</span> · </>}
              {Math.round(recipe.kcal_per_serving)} kcal per portion
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function variantLabel(recipe: CatalogRecipe) {
  return recipe.variant_kind === 'lighter' ? 'Nyttigare' : 'Original';
}
