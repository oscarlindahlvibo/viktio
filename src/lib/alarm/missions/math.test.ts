import { describe, expect, it } from 'vitest';
import { makeProblem, nextProblem } from './math';

describe('matteuppdrag', () => {
  it('genererar rätt uttryck med tre valbara svårighetsgrader', () => {
    expect(makeProblem(1, () => 0)).toEqual({ expression: '2 + 1', answer: 3 });
    expect(makeProblem(2, () => 0)).toEqual({ expression: '20 − 11', answer: 9 });
    expect(makeProblem(2, () => 0.999)).toEqual({ expression: '79 + 39', answer: 118 });
    expect(makeProblem(3, () => 0.999)).toEqual({ expression: '12 × 12 + 29', answer: 173 });
  });

  it('byter uttryck och facit även om slumpen skulle ge samma tal', () => {
    expect(nextProblem(2, makeProblem(2, () => 0), () => 0)).toEqual({ expression: '20 − 12', answer: 8 });
    expect(nextProblem(3, makeProblem(3, () => 0), () => 0)).toEqual({ expression: '5 × 4 + 8', answer: 28 });
  });

  it('behåller ett redan nytt uttryck', () => {
    const original = makeProblem(1, () => 0);
    expect(nextProblem(1, original, () => 0.99)).toEqual({ expression: '9 + 9', answer: 18 });
  });
});
