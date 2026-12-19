import { expect, it } from 'vitest';
import { recipeSearch } from './recipe-synonyms';

it.each([
  ['entrecote', 'Entrecôte med bearnaisesås och klyftpotatis'],
  ['Biff', 'Entrecôte med bearnaisesås och klyftpotatis'],
  ['plankstek', 'Plankstek med bearnaisesås'],
  ['lövbiff', 'Lövbiff med lök'],
  ['köttfärssås', 'Spaghetti bolognese'],
  ['bolognese', 'Pasta med köttfärssås och grönsaker'],
  ['lax ugn', 'Ugnsbakad lax med romsås'],
  ['creme', 'Crème brûlée'],
])('%s hittar %s', (query, name) => expect(recipeSearch(query)({ name })).toBeGreaterThan(0));

it('kombinerar delord över varianter och prioriterar namn', () => {
  const score = recipeSearch('pasta kyckling');
  const recipe = { name: 'Pasta', category: 'vegetariskt', tags: ['snabblagat'] };
  expect(score(recipe)).toBe(-1);
  const classic = { name: 'Pasta', recipe_ingredients: [{ raw_text: '300 g lårfilé' }] };
  expect(score(recipe, classic)).toBeGreaterThan(0);
  expect(score({ name: 'Kycklingfilé med pasta' })).toBeGreaterThan(score(recipe, classic));
  expect(recipeSearch('vego snabb')(recipe)).toBe(0);
  expect(recipeSearch(' ')(recipe)).toBe(0);
});

it('hittar rätter i den fasta katalogen och i tillkommande v8-filer', async () => {
  const { readFileSync, readdirSync, existsSync } = await import('node:fs');
  const root = 'data/recipes';
  const names: string[] = JSON.parse(readFileSync(root + '/dishes.json', 'utf8'))
    .map((dish: { name: string }) => dish.name);
  const added = existsSync(root + '/v8') ? readdirSync(root + '/v8').filter(f => f.endsWith('.json')) : [];
  for (const file of added) names.push(JSON.parse(readFileSync(root + '/v8/' + file, 'utf8')).name);
  for (const term of ['entrecote', 'lax ugn', 'köttfärssås', 'bolognese', 'pasta kyckling']) {
    const score = recipeSearch(term);
    expect(names.some(name => score({ name }) > 0), term).toBe(true);
  }
  for (const name of names) {
    for (const term of ['lövbiff', 'plankstek']) {
      if (name.toLowerCase().includes(term)) expect(recipeSearch(term)({ name })).toBeGreaterThan(0);
    }
  }
});
