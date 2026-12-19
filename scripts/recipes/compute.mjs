// Reads only public foods, sources, recipes and the read-only match_food RPC.
// Never invokes the production mutation RPCs used inside matchIngredient.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { productionModules } from './runtime.mjs';
export const BASE='https://supabase.viktio.vibogruppen.se';
const reference='data/recipes/_reference';
const round=n=>{const scaled=n*10;return Math.round(scaled+Number.EPSILON*Math.max(1,Math.abs(scaled))*8)/10;};
export const fields={kcal:'kcal',protein_g:'protein_g',fat_g:'fat_g',carbohydrate_g:'carbohydrate_g',fiber_g:'fiber_g'};
export async function readCorpus({ includeV8 = true } = {}) {
 const root = 'data/recipes';
 const read = async file => JSON.parse(await readFile(root + '/' + file, 'utf8'));
 const dishes = await read('dishes.json');
 const corpus = await Promise.all(dishes.map(d => read(d.slug + '.json')));
 if (!includeV8) return corpus;
 const files = await readdir(root + '/v8').catch(error => {
  if (error.code === 'ENOENT') return [];
  throw error;
 });
 const used = new Set(corpus.flatMap(r => [r.slug, r.slug + '-lattare']));
 for (const file of files.filter(f => f.endsWith('.json')).sort()) {
  const r = await read('v8/' + file);
  if (file !== r.slug + '.json' || !/^[a-z]+(?:-[a-z]+)*$/.test(r.slug) ||
      used.has(r.slug) || used.has(r.slug + '-lattare') || 'nr' in r ||
      !dishes.some(d => d.category === r.category)) throw Error('Ogiltig v8-fil eller slugkrock: ' + file);
  used.add(r.slug);
  used.add(r.slug + '-lattare');
  corpus.push(r);
 }
 return corpus;
}
export function aggregate(variant, matches, foodById, points) {
 const totals=Object.fromEntries(Object.keys(fields).map(k=>[k,0])); let sum=0,unmatched=0; const lines=[];
 for(const i of variant.ingredients){
  const raw=`${i.weight_g} g ${i.name}`; const m=matches[raw]; if(!m)throw Error('Missing audit '+raw);
  const food=foodById.get(m.food_id); const ignored=m.weight_g===0&&m.confidence==='high'&&!m.food_id;
  const n=food?.food_nutrition?.slice().sort((a,b)=>Number(b.per_amount===100&&b.unit==='g')-Number(a.per_amount===100&&a.unit==='g')||String(a.created_at).localeCompare(String(b.created_at))||a.id.localeCompare(b.id))[0];
  if(!ignored&&(!food||!n||!(n.per_amount>0)||n.kcal==null||m.confidence==='unmatched')) unmatched++;
  let score=ignored?0:n?points.calculatePointsFromNutrition(n,m.weight_g,food.zero_point,undefined,points.V2_CONFIG,{name:food.name,category:food.food_categories?.slug}):null;
  if(score===null)sum=null;else if(sum!==null)sum+=score;
  for(const key of Object.keys(fields)){
   if(ignored)continue;
   if(n?.[key]==null||!n?.per_amount){totals[key]=null;}else if(totals[key]!==null)totals[key]+=n[key]*m.weight_g/n.per_amount;
  }
  lines.push({raw_text:raw,...m,points:score});
 }
 return {per_serving:{...Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,v===null?null:round(v/variant.servings)])),points:sum===null||unmatched?null:round(sum/variant.servings)},unmatched_count:unmatched,lines};
}
// The persisted audit and its tests cover the original 200 only. V8 uses an in-memory audit.
export async function compute({live=false, corpus, persist=true}={}) {
 const {ingredients,points}=await productionModules(); corpus ??= await readCorpus({ includeV8: !persist });
 let snapshot;
 if(live){
  const env=Object.fromEntries((await readFile('.env','utf8')).split('\n').filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const ix=l.indexOf('=');return[l.slice(0,ix),l.slice(ix+1).trim().replace(/^['"]|['"]$/g,'')]}));
  const key=process.env.VITE_SUPABASE_ANON_KEY??env.VITE_SUPABASE_ANON_KEY; if(!key)throw Error('Anon-nyckel saknas');
  const headers={apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'};
  const request=async(path,body)=>{const r=await fetch(`${BASE}/rest/v1/${path}`,{headers,method:body?'POST':'GET',...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error(`Read failed: ${r.status} ${path}`);return r.json();};
  const all=[];for(let offset=0;;offset+=1000){const rows=await request(`foods?select=id,name,zero_point,food_categories(slug),food_sources(slug),food_nutrition(*)&order=id&offset=${offset}&limit=1000`);all.push(...rows);if(rows.length<1000)break;}
  const queries=new Map(),matches={};
  const adapter={rpc:async(name,p)=>{
   if(name==='match_food'){if(!queries.has(p.p_query))queries.set(p.p_query,request('rpc/match_food',p));return {data:await queries.get(p.p_query),error:null};}
   if(name==='apply_ingredient_match'){matches[p.p_ingredient_id]=Object.fromEntries(Object.entries(p).filter(([k])=>k!=='p_ingredient_id').map(([k,v])=>[k.slice(2),v]));return{error:null};}
   throw Error('Forbidden RPC '+name);
  }};
  const raws=[...new Set(corpus.flatMap(r=>[r.classic,r.lighter].filter(Boolean).flatMap(v=>v.ingredients.map(i=>`${i.weight_g} g ${i.name}`))))];
  let cursor=0;await Promise.all(Array.from({length:6},async()=>{while(cursor<raws.length){const raw=raws[cursor++];await ingredients.matchIngredient(adapter,{id:raw,raw_text:raw});}}));
  const selected=new Set(Object.values(matches).map(m=>m.food_id).filter(Boolean));
  snapshot={fetched_at:new Date().toISOString(),base_url:BASE,engine:'v2',method:'production matchIngredient with intercepted apply_ingredient_match; read-only match_food RPC',foods:all.filter(f=>selected.has(f.id)),matches,
   sources:await request('food_sources?select=slug,name,license,license_url,attribution,homepage_url,version'),existing_recipes:await request('recipes?select=id,name&order=name')};
  if (persist) { await mkdir(reference,{recursive:true});await writeFile(`${reference}/foods.json`,JSON.stringify(snapshot,null,2)+'\n');
 }
 }else snapshot=JSON.parse(await readFile(`${reference}/foods.json`,'utf8'));
 const byId=new Map(snapshot.foods.map(f=>[f.id,f]));
 const results=corpus.map(r=>({slug:r.slug,name:r.name,classic:aggregate(r.classic,snapshot.matches,byId,points),lighter:r.lighter?aggregate(r.lighter,snapshot.matches,byId,points):null}));
 if (!persist) return results;
 const hash=createHash('sha256').update(JSON.stringify(corpus)).digest('hex');
 await writeFile(`${reference}/computed.json`,JSON.stringify({foods_fetched_at:snapshot.fetched_at,corpus_sha256:hash,engine:'v2',recipes:results},null,2)+'\n');
 const fmt=x=>x==null?'okänt':x.toFixed(1).replace('.',',');
 const clean=results.filter(r=>r.classic.unmatched_count===0&&(!r.lighter||r.lighter.unmatched_count===0));
 const below=results.filter(r=>r.lighter&&r.lighter.per_serving.points>r.classic.per_serving.points*.8);
 const outside=results.flatMap((r,index)=>['classic','lighter'].filter(k=>r[k]&&['dinner','lunch'].includes(corpus[index].meal_type)&&!['tillbehor','bakverk'].includes(corpus[index].serving_role)&&!(r[k].per_serving.kcal>=150&&r[k].per_serving.kcal<=1100)).map(k=>`${r.name} (${k}): ${fmt(r[k].per_serving.kcal)} kcal`));
 const same=snapshot.existing_recipes.filter(e=>corpus.some(r=>r.name.toLocaleLowerCase('sv')===e.name.toLocaleLowerCase('sv')));
 const report=`# Receptöversikt\n\n200 egna recept, ${results.filter(r=>r.lighter).length} lättare varianter. Beräknat med produktionskodens v2 och matchIngredient mot publika foods/match_food, endast läsning. Katalog hämtad ${snapshot.fetched_at}. ${clean.length}/200 rätter har 0 omatchade ingredienser i båda varianterna. Avsiktligt ignorerade små kryddor och vatten räknas enligt produktionsmatchningen som vikt 0.\n\nPoäng avrundas per ingrediensrad innan summan delas med antalet portioner. Näring skalas från vald näringsrad; saknade fält visas som okända. Vikter avser hela satsens ätliga råvaror enligt angivet tillstånd, inte färdig portionsvikt. Bakverk jämförs per lika stor andel av satsen. Kcal visas klassisk/lättare. Vald katalogkälla (Livsmedelsverket eller befintlig Viktio-vara med samma namn), licens och attribution finns i [schema](schema.md) och ögonblicksbilden.\n\n| Rätt | Klassisk poäng/portion | Lättare poäng/portion | kcal/portion klassisk / lättare | Omatchade klassisk / lättare |\n|---|---:|---:|---:|---:|\n${results.map(r=>`| ${r.name} | ${fmt(r.classic.per_serving.points)} | ${r.lighter?fmt(r.lighter.per_serving.points):'—'} | ${fmt(r.classic.per_serving.kcal)} / ${r.lighter?fmt(r.lighter.per_serving.kcal):'—'} | ${r.classic.unmatched_count} / ${r.lighter?.unmatched_count??'—'} |`).join('\n')}\n\n## Avvikelser att granska\n\n${below.length?below.map(r=>`- ${r.name}: ${fmt(100*(1-r.lighter.per_serving.points/r.classic.per_serving.points))} % lägre poäng; under målet 20 %.`).join('\n'):'Alla lättare varianter når minst 20 % lägre poäng.'}\n\nHuvudrätter utanför 150–1 100 kcal: ${outside.length? '\n'+outside.map(x=>'- '+x).join('\n'):'inga.'}\n\n## Befintliga recept\n\nDen publika läsningen gav ${snapshot.existing_recipes.length} recept, inte briefens 18. Exakta namnöverlapp: ${same.map(r=>r.name).join(', ')}. Äldre rader ändras inte. Tematiska överlapp finns dessutom för bolognese, yoghurt med bär/nötter, ägg/keso, kycklinggryta/-kebab/-sallad, lax med gryn, torsk med potatis och bönrätter.\n`;
 await writeFile('docs/recept/oversikt.md',report);
 console.log(JSON.stringify({recipes:results.length,lighter:results.filter(r=>r.lighter).length,fully_matched:clean.length,below20:below.map(r=>[r.slug,r.classic.per_serving.points,r.lighter.per_serving.points]),outside},null,2));
 return results;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await compute({live:process.argv.includes('--live')});
