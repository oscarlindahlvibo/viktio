// Only v9-a files are written. Supabase traffic is read-only through compute.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { compute, readCorpus, BASE } from './compute.mjs';
import { validateRecipe, webpDimensions } from './v8-a-check.mjs';
const PREFIX = 'lchf-hem-';
const REPORT = 'docs/recept/v9-a-lista.md';
export function assertNutrition(result) {
 const n = result.classic.per_serving;
 if (result.classic.unmatched_count !== 0) throw Error(`Omatchat: ${result.slug}`);
 if (!Number.isFinite(n.carbohydrate_g) || n.carbohydrate_g > 8 || n.carbohydrate_g < 0) throw Error(`Kolhydrater över mål eller okända: ${result.slug}`);
 if (!Number.isFinite(n.protein_g) || n.protein_g <= 0 || !Number.isFinite(n.points) || n.points < 0 || !(n.kcal >= 300 && n.kcal <= 1100)) throw Error(`Ofullständig näring eller orimlig måltid: ${result.slug}`);
}
export function validateMatches(results, foods) {
 const byId = new Map(foods.map(f => [f.id, f]));
 for (const r of results) for (const m of r.classic.lines) {
  if (!m.food_id && m.weight_g === 0 && m.confidence === 'high') continue;
  const expected = m.raw_text.replace(/^\d+(?:\.\d+)? g /, '');
  const food = byId.get(m.food_id);
  if (!food || food.name.toLocaleLowerCase('sv') !== expected.toLocaleLowerCase('sv')) throw Error('Oväntad råvaruträff: ' + m.raw_text + ' -> ' + food?.name);
  if (Number(m.raw_text.split(' ')[0]) !== m.weight_g) throw Error('Fel matchad vikt: ' + m.raw_text);
 }
}
async function readSelectedFoods(ids) {
 const env = Object.fromEntries((await readFile('.env','utf8')).split('\n').filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const ix=l.indexOf('=');return[l.slice(0,ix),l.slice(ix+1).trim().replace(/^['"]|['"]$/g,'')]}));
 const key = process.env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY;
 if (!key) throw Error('Anon-nyckel saknas');
 const headers = { apikey:key, Authorization:`Bearer ${key}` };
 const foods=[];
 for (let at=0; at<ids.length; at+=25) {
  const response = await fetch(`${BASE}/rest/v1/foods?select=id,name,source_version,source_fetched_at,food_sources(slug)&id=in.(${ids.slice(at,at+25).join(',')})`, {headers, signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw Error('Katalogläsning misslyckades: ' + response.status);
  foods.push(...await response.json());
 }
 const response = await fetch(`${BASE}/rest/v1/recipes?select=id,name&order=name`, {headers, signal:AbortSignal.timeout(30000)});
 if (!response.ok) throw Error('Receptläsning misslyckades: ' + response.status);
 return { foods, existing_recipes:await response.json() };
}
export async function run(args = process.argv.slice(2)) {
 const all = await readCorpus();
 const corpus = all.filter(r => r.slug.startsWith(PREFIX));
 if (!corpus.length) throw Error('Inga v9-a-recept');
 for (const r of corpus) {
  await validateRecipe(r, all.filter(p => p !== r));
  if (r.lighter !== null || r.classic.servings !== 4 || r.meal_type !== 'dinner' || 'nr' in r) throw Error('Fel v9-a-kontrakt: ' + r.slug);
 }
 const hash = createHash('sha256').update(JSON.stringify(corpus)).digest('hex');
 const snapshotPath = '/tmp/v9-a-audit.json';
 let results, snapshot;
 if (args.includes('--live')) {
  results = await compute({ live: true, corpus, persist: false });
  // Preserve the matched rows returned by compute without duplicating matching rules.
  const matches = Object.fromEntries(results.flatMap(r => r.classic.lines.map(l => [l.raw_text, l])));
  const metadata = await readSelectedFoods([...new Set(Object.values(matches).map(m => m.food_id).filter(Boolean))]);
  snapshot = { base_url: BASE, fetched_at: new Date().toISOString(), corpus_sha256: hash, matches, results, ...metadata };
  await writeFile(snapshotPath, JSON.stringify(snapshot, null, 2) + '\n');
 } else {
  snapshot = JSON.parse(await readFile(snapshotPath, 'utf8'));
  if (snapshot.corpus_sha256 !== hash || snapshot.base_url !== BASE) throw Error('Föråldrad revisionsbild, kör --live');
  results = snapshot.results;
 }
 results.forEach(assertNutrition);
 validateMatches(results, snapshot.foods);
 for (const r of corpus) if (snapshot.existing_recipes.some(e => e.name.toLocaleLowerCase('sv') === r.name.toLocaleLowerCase('sv'))) throw Error('Namnet finns i publika databasen: ' + r.name);
 const missing = [];
 const images = await Promise.all(corpus.map(async r => {
  try {
   const b = await readFile(`media/recipes/${r.slug}.webp`);
   const [w, h] = webpDimensions(b);
   if (w !== 1024 || h !== 1024 || b.length >= 200000) throw Error('Fel bildmått eller filstorlek: ' + r.slug);
   return '1024 × 1024, WebP < 200 kB';
  } catch (e) { if (e.code !== 'ENOENT') throw e; missing.push(r.slug); return 'Saknas'; }
 }));
 const old = await readFile(REPORT, 'utf8').catch(() => '');
 const preserved = old.includes('<!-- EDITORIAL -->') ? old.slice(old.indexOf('<!-- EDITORIAL -->')) : '<!-- EDITORIAL -->\n';
 const fmt = n => n.toFixed(1).replace('.', ',');
 const bySlug = new Map(results.map(r => [r.slug, r]));
 const rows = corpus.map((r, i) => {const a = bySlug.get(r.slug).classic; const n = a.per_serving; return `| ${r.slug} | ${r.name} | ${r.category} | ${r.meal_type} | ${fmt(n.carbohydrate_g)} | ${fmt(n.protein_g)} | ${fmt(n.points)} | ${fmt(n.kcal)} | ${a.unmatched_count} | ${images[i]} |`;});
 const matchRows = Object.entries(snapshot.matches).sort(([a],[b]) => a.localeCompare(b,'sv')).map(([raw,m]) => `| ${raw} | ${m.food_id ?? 'Avsiktligt ignorerad'} | ${m.weight_g} | ${m.confidence} |`);
 await writeFile(REPORT, `# v9-a · Svenska vardagsmiddagar\n\n${corpus.length} receptfiler av målet cirka 100. Fyra portioner per rätt, ingen lättare variant. Alla beräknade rätter har högst 8 g kolhydrater per portion. ${missing.length ? `${missing.length} bilder saknas; omgången är inte klar.` : 'Samtliga bildfiler klarar den tekniska kontrollen.'}\n\n## Beräkning och kontroll\n\nKatalog och matchning lästes ${snapshot.fetched_at}. Produktionskodens oförändrade matchIngredient och compute/aggregate används, inklusive v2-poäng per ingrediensrad. apply_ingredient_match fångas lokalt av compute och skickas aldrig till servern. Endast publika läsningar mot ${BASE}. Ingen provlagning har gjorts. Råvikter avser ätlig del; kokvatten hälls av. Samtliga angivna mängder stekfett räknas med. Kryddor och vatten som produktionsparsern avsiktligt ignorerar bidrar inte till näringen. Näringsvärden och poäng är uppskattningar. Kolhydrater avser katalogens carbohydrate_g, utan ytterligare fiberavdrag.\n\nKorpus SHA-256: \`${hash}\`. Reproducera med \`node scripts/recipes/v9-a-check.mjs --live\`; revisionsbild i \`/tmp/v9-a-audit.json\`. Utan --live används samma bild och korpushashen kontrolleras. Revisionsbilden ligger utanför git; valda UUID:n bevaras även nedan.\n\nKälla för SLV-rader: Livsmedelsverket (CC BY 4.0), version saknas där katalogen inte anger den. [Livsmedelsdatabasen](https://www.livsmedelsverket.se/livsmedel-och-innehall/naringsamne/livsmedelsdatabasen), [licens](https://creativecommons.org/licenses/by/4.0/). Befintliga Viktio-rader har Viktio, egna uppgifter som källa. Viktios poäng beräknas separat. Recepttexter och mängder är egna formuleringar och uppskattningar.\n\n| Slug | Namn | Kategori | Måltid | Kolhydrater g/portion | Protein g/portion | Poäng/portion v2 | kcal/portion | Omatchade | Bildstatus teknisk |\n|---|---|---|---|---:|---:|---:|---:|---:|---|\n${rows.join('\n')}\n\n## Råvarumatchning\n\n| Råtext | Valt katalog-ID | Matchad vikt g | Säkerhet |\n|---|---|---:|---|\n${matchRows.join('\n')}\n\n## Valda råvaror och källor\n\n| Katalog-ID | Namn | Källa | Version |\n|---|---|---|---|\n${snapshot.foods.map(f=>`| ${f.id} | ${f.name} | ${f.food_sources?.slug ?? 'Okänd'} | ${f.source_version ?? 'Saknas'} |`).join('\n')}\n\n${preserved}`);
 console.log(JSON.stringify({ recipes: corpus.length, unmatched: results.reduce((s,r)=>s+r.classic.unmatched_count,0), maxCarbohydrate: Math.max(...results.map(r=>r.classic.per_serving.carbohydrate_g)), missingImages: missing, nutrition: results.map(r=>({slug:r.slug,...r.classic.per_serving})) }, null, 2));
 if (missing.length && !args.includes('--allow-missing-images')) process.exitCode = 1;
 return {corpus, results, images};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run();
