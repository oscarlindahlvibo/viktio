import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { recipeDocumentSchema, recipeImageUrl, type RecipeDocument } from './recipes';
import { calculatePointsFromNutrition, V2_CONFIG } from './points';
import type { FoodNutrition } from './types';

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const dishes: {nr:number;slug:string;name:string;category:string;meal_type:string}[] = read('data/recipes/dishes.json');
const corpus: RecipeDocument[] = dishes.map(d => read(`data/recipes/${d.slug}.json`));
const snapshot = read('data/recipes/_reference/foods.json');
const computed = read('data/recipes/_reference/computed.json');
const round = (n: number) => Math.round(n*10+Number.EPSILON*Math.max(1,Math.abs(n*10))*8)/10;

describe('Viktios fasta receptkorpus', () => {
  it('contains exactly the 200 fixed dish files without renaming or extra top-level recipes', () => {
    expect(dishes).toHaveLength(200);
    expect(new Set(dishes.map(d=>d.slug)).size).toBe(200);
    expect(readdirSync('data/recipes').filter(f=>f.endsWith('.json')&&f!=='dishes.json').sort())
      .toEqual(dishes.map(d=>d.slug+'.json').sort());
  });
  it.each(corpus)('$nr $name: schema, fixed metadata, same yield and a brief lighter explanation', r => {
    const parsed=recipeDocumentSchema.parse(r);
    expect(parsed).toMatchObject(dishes.find(d=>d.slug===r.slug)!);
    for (const v of [r.classic,r.lighter].filter(v=>v!==null)) {
      expect(v.ingredients.every(i=>i.weight_g>0)).toBe(true);
      expect(v.steps.join(' ')).not.toMatch(/hoppa över (mat|måltid)|träna bort|ersätt.{0,15}mat.{0,15}vatten|\bpoints\b|!/i);
    }
    if(r.lighter) {
      expect(r.lighter.summary.length).toBeLessThanOrEqual(600);
      expect(r.lighter.summary).not.toContain('!');
      expect(r.lighter.ingredients).not.toEqual(r.classic.ingredients);
    }
  });
  it('rejects invalid quantities, missing summaries and a smaller comparison yield', () => {
    const base=corpus[0];
    expect(recipeDocumentSchema.safeParse({...base,lighter:{...base.lighter,summary:''}}).success).toBe(false);
    expect(recipeDocumentSchema.safeParse({...base,lighter:{...base.lighter,servings:8}}).success).toBe(false);
    expect(recipeDocumentSchema.safeParse({...base,classic:{...base.classic,ingredients:[{name:'Potatis rå',amount:100,unit:'g',weight_g:0}]}}).success).toBe(false);
    expect(recipeDocumentSchema.safeParse({...base,classic:{...base.classic,steps:['För kort']}}).success).toBe(false);
  });
  it('binds both variants to the fixed shared image path and rejects unsafe slugs', () => {
    expect(recipeImageUrl(dishes[0].slug)).toBe('https://supabase.viktio.vibogruppen.se/storage/v1/object/public/media/recipes/kottbullar-potatismos.webp');
    expect(()=>recipeImageUrl('../photo')).toThrow();
  });
  it('has a reproducible audit for this exact corpus and public read-only source', () => {
    expect(computed.corpus_sha256).toBe(createHash('sha256').update(JSON.stringify(corpus)).digest('hex'));
    expect(snapshot.base_url).toBe('https://supabase.viktio.vibogruppen.se');
    expect(snapshot.engine).toBe('v2');
    expect(computed.recipes).toHaveLength(200);
    expect(snapshot.sources.find((s:{slug:string})=>s.slug==='livsmedelsverket')).toMatchObject({license:'CC BY 4.0'});
  });
  it.each(corpus)('$slug: production v2 agrees with every cached ingredient and nutrition total', r => {
    const result=computed.recipes.find((c:{slug:string})=>c.slug===r.slug);
    const byId=new Map<string,any>(snapshot.foods.map((f:any)=>[f.id,f]));
    for(const kind of ['classic','lighter'] as const){
      const variant=r[kind]; if(!variant) {expect(result[kind]).toBeNull();continue;}
      let sum=0; const totals: Record<string,number>={kcal:0,protein_g:0,fat_g:0,carbohydrate_g:0,fiber_g:0};
      for(const i of variant.ingredients){
        const raw=`${i.weight_g} g ${i.name}`;
        const m=snapshot.matches[raw]; expect(m,raw).toBeDefined();
        if(!m.food_id){expect(m).toMatchObject({weight_g:0,confidence:'high'});continue;}
        expect(m.weight_g,raw).toBe(i.weight_g);
        expect(['high','medium']).toContain(m.confidence);
        const f=byId.get(m.food_id)!;
        expect(['livsmedelsverket','viktio']).toContain(f.food_sources.slug);
        const n:FoodNutrition=f.food_nutrition.slice().sort((a:FoodNutrition & {created_at:string},b:FoodNutrition & {created_at:string})=>Number(b.per_amount===100&&b.unit==='g')-Number(a.per_amount===100&&a.unit==='g')||String(a.created_at).localeCompare(String(b.created_at))||a.id.localeCompare(b.id))[0];
        const p=calculatePointsFromNutrition(n,m.weight_g,f.zero_point,undefined,V2_CONFIG,{name:f.name,category:f.food_categories?.slug});
        expect(p).not.toBeNull(); sum+=p!;
        for(const key of Object.keys(totals)) {
          const value=n[key as keyof FoodNutrition]; expect(typeof value,`${raw}: ${key}`).toBe('number');
          totals[key]+=Number(value)*m.weight_g/n.per_amount;
        }
      }
      expect(result[kind].unmatched_count).toBe(0);
      expect(result[kind].per_serving.points).toBe(round(sum/variant.servings));
      for(const key of Object.keys(totals))expect(result[kind].per_serving[key],key).toBe(round(totals[key]/variant.servings));
      if(r.serving_role==='huvudratt'&&['lunch','dinner'].includes(r.meal_type)){
        expect(result[kind].per_serving.kcal).toBeGreaterThanOrEqual(150);
        expect(result[kind].per_serving.kcal).toBeLessThanOrEqual(1100);
      }
    }
    if(result.lighter)expect(result.lighter.per_serving.points).toBeLessThanOrEqual(result.classic.per_serving.points*.8+1e-8);
  });
});

// Exercise the script's aggregation itself, including incomplete food records.
import { aggregate } from '../../scripts/recipes/compute.mjs';
import * as productionPoints from './points';
it('aggregation never turns an unmatched ingredient or missing energy into known zero points', () => {
  const r=corpus[0].classic;
  const matches=structuredClone(snapshot.matches);
  const raw=`${r.ingredients[0].weight_g} g ${r.ingredients[0].name}`;
  matches[raw]={...matches[raw],food_id:null,confidence:'unmatched'};
  const foods=new Map<string,any>(snapshot.foods.map((f:any)=>[f.id,f]));
  const missing=aggregate(r,matches,foods,productionPoints);
  expect(missing.unmatched_count).toBe(1);
  expect(missing.per_serving.points).toBeNull();
  expect(missing.per_serving.kcal).toBeNull();
  const real=structuredClone(snapshot.matches);
  const selected=structuredClone(foods.get(real[raw].food_id));
  for(const n of selected.food_nutrition)n.kcal=null;
  foods.set(selected.id,selected);
  expect(aggregate(r,real,foods,productionPoints).per_serving.points).toBeNull();
});
it('aggregation retains unknown nutrition independently of otherwise calculable points', () => {
  const r=corpus[0].classic;
  const raw=`${r.ingredients[0].weight_g} g ${r.ingredients[0].name}`;
  const foods=new Map<string,any>(snapshot.foods.map((f:any)=>[f.id,structuredClone(f)]));
  for(const n of foods.get(snapshot.matches[raw].food_id).food_nutrition)n.fiber_g=null;
  const result=aggregate(r,snapshot.matches,foods,productionPoints);
  expect(result.per_serving.fiber_g).toBeNull();
  expect(typeof result.per_serving.points).toBe('number');
});
it('aggregation refuses an outdated audit with an ingredient missing from the snapshot', () => {
  expect(()=>aggregate(corpus[0].classic,{},new Map(),productionPoints)).toThrow('Missing audit');
});
