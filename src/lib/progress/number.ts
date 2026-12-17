import { positiveNumber } from '@/lib/safety';

export function parsePositiveDecimal(input: FormDataEntryValue | null, max = Infinity) {
  const text = typeof input === 'string' ? input.trim() : '';
  if (!/^\d+(?:[.,]\d+)?$/.test(text)) return null;
  const value = Number(text.replace(',', '.'));
  return positiveNumber(value) && value <= max ? value : null;
}
