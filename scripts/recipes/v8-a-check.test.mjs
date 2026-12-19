import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { SLUGS, validateRecipe as validateWithContract, matchReadOnly, webpDimensions } from './v8-a-check.mjs';
import * as productionIngredients from '../../supabase/functions/_shared/ingredients.ts';
import { recipeDocumentSchema } from '../../src/lib/recipes.ts';
const contract=recipeDocumentSchema.innerType().omit({nr:true});
const validateRecipe=(recipe,existing)=>validateWithContract(recipe,existing,contract);
const corpus=SLUGS.map(slug=>JSON.parse(readFileSync(`data/recipes/v8/${slug}.json`,'utf8')));

describe('v8-a, nya recept utan det äldre nr-fältet',()=>{
 it.each(corpus)('$slug: följer schema och anger fyra portioner mat',async recipe=>{
  await expect(validateRecipe(recipe,corpus.filter(r=>r!==recipe))).resolves.toEqual(recipe);
 });
 it('nekar felaktiga vikter, gamla nr, dubbletter och olika antal jämförelseportioner',async()=>{
  const base=structuredClone(corpus[0]);
  base.classic.ingredients[0].weight_g=0;
  await expect(validateRecipe(base)).rejects.toThrow();
  await expect(validateRecipe({...corpus[0],nr:1})).rejects.toThrow();
  await expect(validateRecipe(corpus[0],[corpus[0]])).rejects.toThrow('Dubblett');
  const r=structuredClone(corpus.find(r=>r.lighter));r.lighter.servings=5;
  await expect(validateRecipe(r)).rejects.toThrow();
 });
 it('kräver fyra portioner huvudrätt, känd kategori och tillräckligt med steg',async()=>{
  const r=structuredClone(corpus[0]);r.classic.servings=3;
  await expect(validateRecipe(r)).rejects.toThrow('fyra portioner');
  await expect(validateRecipe({...corpus[0],category:'ny-kategori'})).rejects.toThrow('Ny kategori');
  const short=structuredClone(corpus[0]);short.classic.steps=short.classic.steps.slice(0,3);
  await expect(validateRecipe(short)).rejects.toThrow();
 });
 it('fångar matchningsskrivningar lokalt och skickar endast match_food till nätadaptern',async()=>{
  const ingredients=productionIngredients;
  const calls=[];
  const request=async(path,p)=>{calls.push({path,p});return [{food_id:'verklig-katalog-id',name:'Pasta okokt',score:1}];};
  const r={classic:{ingredients:[{name:'Pasta okokt',weight_g:320},{name:'vatten',weight_g:600}]},lighter:null};
  const result=await matchReadOnly([r,r],[{id:'verklig-katalog-id'}],request,ingredients);
  expect(calls.map(c=>c.path)).toEqual(['rpc/match_food']);
  expect(result.matches['320 g Pasta okokt']).toMatchObject({food_id:'verklig-katalog-id',weight_g:320,confidence:'high'});
  expect(result.matches['600 g vatten']).toMatchObject({food_id:null,weight_g:0,confidence:'high'});
  expect(result.foods).toEqual([{id:'verklig-katalog-id'}]);
 });
 it('avbryter om produktionsadaptern skulle försöka använda en annan RPC',async()=>{
  const ingredients={matchIngredient:async db=>db.rpc('unexpected_write',{})};
  await expect(matchReadOnly([{classic:{ingredients:[{name:'Pasta okokt',weight_g:320}]}}],[],async()=>{throw Error('Får inte nå nätverket');},ingredients)).rejects.toThrow('Förbjuden RPC');
 });
 it('läser WebP-mått och nekar filer som bara har rätt filändelse',()=>{
  expect(()=>webpDimensions(Buffer.from('not a webp'))).toThrow('Ogiltig WebP');
  const b=Buffer.alloc(30);b.write('RIFF',0);b.writeUInt32LE(22,4);b.write('WEBPVP8X',8);b.writeUInt32LE(10,16);b.writeUIntLE(1023,24,3);b.writeUIntLE(1023,27,3);
  expect(webpDimensions(b)).toEqual([1024,1024]);
  b.writeUInt32LE(200,16);expect(()=>webpDimensions(b)).toThrow('Avbruten WebP');
 });
 it.each(SLUGS)('%s: har en verklig kvadratisk WebP under 200 kB',slug=>{
  const b=readFileSync(`media/recipes/${slug}.webp`);
  expect(webpDimensions(b)).toEqual([1024,1024]);expect(b.length).toBeLessThan(200000);
 });
});
