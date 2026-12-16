const portions = [
  [0.25, '¼'],
  [0.5, '½'],
  [1, '1'],
  [1.5, '1½'],
  [2, '2'],
] as const;

export function PortionPresets({ selected, onSelect, disabled }: {
  selected: number;
  disabled?: boolean;
  onSelect: (amount: number) => void;
}) {
  return (
    <div role="group" aria-label="Snabbval för portioner" className="mt-2 grid grid-cols-5 gap-2">
      {portions.map(([amount, label]) => (
        <button key={amount} type="button" aria-pressed={selected === amount} disabled={disabled}
          aria-label={`${label} portion${amount > 1 ? 'er' : ''}`}
          className="min-h-[44px] rounded-xl border bg-card text-sm font-medium aria-pressed:border-primary aria-pressed:bg-primary-lighter disabled:opacity-50"
          onClick={() => onSelect(amount)}>
          {label}
        </button>
      ))}
    </div>
  );
}
