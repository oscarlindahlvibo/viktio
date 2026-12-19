import { describe, it, expect } from 'vitest';
import { assertNutrition, validateMatches } from './v9-a-check.mjs';
import { recipeDocumentSchema } from '../../src/lib/recipes.ts';
const result = (nutrition = {}, unmatched_count = 0) => ({slug:'lchf-hem-prov',classic:{unmatched_count,per_serving:{carbohydrate_g:7.9,protein_g:35,points:12,kcal:500,...nutrition}}});
describe('v9-a näringsgränser', () => {
 it('godtar komplett huvudrätt vid övre målet 8 g', () => expect(() => assertNutrition(result({carbohydrate_g:8}))).not.toThrow());
 it.each([8.1,10,11,null,NaN,-1])('nekar kolhydrater %s', carb => expect(() => assertNutrition(result({carbohydrate_g:carb}))).toThrow());
 it('nekar ofullständig matchning även med låg beräknad kolhydratmängd', () => expect(() => assertNutrition(result({},1))).toThrow());
 it.each([{protein_g:null},{protein_g:NaN},{points:null},{points:NaN},{kcal:299},{kcal:1101}])('nekar ofullständig eller orimlig näring %j', n => expect(() => assertNutrition(result(n))).toThrow());
});
describe('v9-a råvarumatchning', () => {
 const check=(line,foods=[]) => validateMatches([{classic:{lines:[line]}}],foods);
 it('godtar parserns avsiktligt ignorerade krydda', () => expect(() => check({raw_text:'2 g timjan',food_id:null,weight_g:0,confidence:'high'})).not.toThrow());
 it('godtar exakt katalogträff med oförändrad vikt', () => expect(() => check({raw_text:'300 g Broccoli',food_id:'b',weight_g:300},[{id:'b',name:'Broccoli'}])).not.toThrow());
 it('nekar fel råvara trots giltigt UUID och näring', () => expect(() => check({raw_text:'3 g kummin',food_id:'f',weight_g:3},[{id:'f',name:'Kummel rå'}])).toThrow('Oväntad'));
 it('nekar ändrad vikt', () => expect(() => check({raw_text:'300 g Broccoli',food_id:'b',weight_g:100},[{id:'b',name:'Broccoli'}])).toThrow('vikt'));
 it('nekar omatchad rad med nollvikt och låg säkerhet', () => expect(() => check({raw_text:'2 g timjan',food_id:null,weight_g:0,confidence:'low'})).toThrow());
});

describe('v9-a levererade recept och bilder', () => {
 it('validerar varje egen fil och kräver kompletta 25-omgångar med tekniskt riktiga bilder', async () => {
  const { readCorpus } = await import('./compute.mjs');
  const { validateRecipe, webpDimensions } = await import('./v8-a-check.mjs');
  const { readFile } = await import('node:fs/promises');
  // Vitest imports the real schema directly; CLI validation transpiles it in a temp dir.
  const contract = recipeDocumentSchema.innerType().omit({nr:true});
  const all = await readCorpus();
  const own = all.filter(r => r.slug.startsWith('lchf-hem-'));
  expect(own.length).toBeGreaterThanOrEqual(25);
  expect(own.length % 25).toBe(0);
  for (const r of own) {
   await validateRecipe(r, all.filter(other => other !== r), contract);
   expect(r.lighter).toBeNull();
   expect(r.classic.servings).toBe(4);
   expect(new Set(r.classic.ingredients.map(i => i.name)).size).toBe(r.classic.ingredients.length);
   const b = await readFile(`media/recipes/${r.slug}.webp`);
   expect(webpDimensions(b)).toEqual([1024,1024]);
   expect(b.length).toBeLessThan(200000);
  }
 });
});
