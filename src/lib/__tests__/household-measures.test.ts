import { describe, expect, it } from 'vitest';
import { formatQuantity, formatVolume, householdMeasure } from '../household-measures';

describe('householdMeasure', () => {
  it('counts eggs and onions instead of weighing them', () => {
    expect(householdMeasure('220 g Ägg rått')).toEqual({ amount: '4', name: 'ägg' });
    expect(householdMeasure('150 g Lök gul')).toEqual({ amount: '1 ½', name: 'gula lökar' });
    expect(householdMeasure('100 g Lök gul')).toEqual({ amount: '1', name: 'gul lök' });
  });
  it('uses dl for liquids and dry goods, never litres for flour', () => {
    expect(householdMeasure('800 g Mjölk fett 3% berikad')).toEqual({ amount: '8 dl', name: 'mjölk' });
    expect(householdMeasure('240 g Vetemjöl')).toEqual({ amount: '4 dl', name: 'vetemjöl' });
    expect(householdMeasure('600 g Vetemjöl')?.amount).toBe('10 dl');
    expect(householdMeasure('1300 g vatten')?.amount).toBe('1,3 l');
  });
  it('uses spoons for small amounts and grams for meat and large butter amounts', () => {
    expect(householdMeasure('25 g Rapsolja')?.amount).toBe('2 msk');
    expect(householdMeasure('10 g Bakpulver')?.amount).toBe('2 tsk');
    expect(householdMeasure('2 g Salt m. jod')?.amount).toBe('2 krm');
    expect(householdMeasure('28 g Smör fett 80%')?.amount).toBe('2 msk');
    expect(householdMeasure('70 g Smör fett 80%')).toEqual({ amount: '70 g', name: 'smör' });
    expect(householdMeasure('600 g Blandfärs rå nöt 50% gris 50%')).toEqual({ amount: '600 g', name: 'blandfärs' });
  });
  it('scales with the chosen number of portions', () => {
    expect(householdMeasure('220 g Ägg rått', 0.5)?.amount).toBe('2');
    expect(householdMeasure('800 g Mjölk fett 3% berikad', 0.25)?.amount).toBe('2 dl');
  });
  it('keeps unknown catalog items in grams and ignores non-catalog text', () => {
    expect(householdMeasure('123 g Okänd vara')).toEqual({ amount: '120 g', name: 'Okänd vara' });
    expect(householdMeasure('2 dl mjölk')).toBeNull();
    expect(householdMeasure('Sås')).toBeNull();
  });
});

describe('formatting', () => {
  it('rounds to quarters below one, halves to five and whole numbers above', () => {
    expect(formatQuantity(0.3)).toBe('¼');
    expect(formatQuantity(2.4)).toBe('2 ½');
    expect(formatQuantity(16.4)).toBe('16');
    expect(formatVolume(12)).toBe('2 ½ tsk');
  });
});
