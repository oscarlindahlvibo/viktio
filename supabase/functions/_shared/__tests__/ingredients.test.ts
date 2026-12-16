import { describe, expect, it } from 'vitest';
import { applySynonyms, isHeading, parseIngredient } from '../ingredients';

describe('parseIngredient', () => {
  it.each([
    ['2 dl havregryn', 'havregryn', 70],
    ['1 gul lök, finhackad', 'gul lök', 100],
    ['1 paket kycklingfilé (ca 500 g)', 'kycklingfilé', 500],
    ['1 burk krossade tomater', 'krossade tomater', 400],
    ['3-4 morötter', 'morötter', 245],
    ['150 g riven ost', 'ost', 150],
    ['4 äggulor (Från Sverige)', 'äggulor', 72],
    ['65 g babygrönkål', 'grönkål', 65],
    ['1 ½ dl grädde', 'grädde', 150],
    ['4 skivor bacon', 'bacon', 60],
    ['1 kruka färsk dragon', 'dragon', 25],
    ['4 plankor till plankstek', 'plankor', 400],
  ])('%s', (line, name, grams) => {
    const parsed = parseIngredient(line);
    expect(parsed.name).toBe(name);
    expect(parsed.grams).toBeCloseTo(grams, 0);
  });

  it('leaves amount-less lines without a weight', () => {
    expect(parseIngredient('Salt och peppar').grams).toBeNull();
  });
});

describe('isHeading', () => {
  it.each([
    ['Duchessemos', true],
    ['Baconlindade haricots verts', true],
    ['Garnering', true],
    ['salt', false],
    ['3 äggulor', false],
    ['svartpeppar, nymalen', false],
  ])('%s', (line, expected) => {
    expect(isHeading(line)).toBe(expected);
  });
});


describe('quantity and cooking state regressions', () => {
  it.each([
    ['1 1/2 kg potatis', 1500], ['1½ dl grädde', 150], ['1,5 dl grädde', 150],
    ['½ tsk olja', 2.3], ['2 burkar kikärtor à 400 g', 800], ['2 förp à 250 g', 500],
    ['1 dl kokosmjölk', 100], ['1 dl vetemjöl', 60], ['1 dl socker', 85],
    ['1 dl ris okokt', 85], ['1 dl vatten', 100], ['1 burk tonfisk', 120],
    ['1 burk krossade tomater', 400], ['1 burk kokosmjölk', 400],
  ])('%s weighs %s g', (raw, grams) => expect(parseIngredient(raw).grams).toBeCloseTo(grams, 1));
  it.each(['kokt ris', 'kokt pasta', 'kokta bönor', 'okokt ris', 'torr pasta'])(
    'preserves %s in search', name => {
      const parsed = parseIngredient(`200 g ${name}`);
      expect(parsed.name).toBe(name);
      expect(applySynonyms(parsed.name)).toBe(name);
    },
  );
});
