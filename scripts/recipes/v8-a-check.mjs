// Only v8-a files are owned here. Network access is restricted to public reads.
// Usage: node scripts/recipes/v8-a-check.mjs --live [--catalog /tmp/v8-a-catalog.json]
//        node scripts/recipes/v8-a-check.mjs --snapshot /tmp/v8-a-audit.json
import { readFile, writeFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import { createRequire } from 'node:module';
import { aggregate, BASE } from './compute.mjs';
import { productionModules } from './runtime.mjs';

export const SLUGS = [
 'kalvsylta-senap-potatis',
 'kolja-persiljesas',
 'rodspatta-citron-potatis',
 'sill-graddfil-knackebrod',
 'rakor-agg-potatissallad',
 'fiskgratang-rakor-dill',
 'laxburgare-dillsas',
 'kycklinglarfile-svamp-pasta',
 'kycklingfile-bacon-purjo',
 'falukorv-ugn-senap-ost',
 'korvsoppa-rotfrukter',
 'kassler-pasta-purjo',
 'kottfarspaj-tomat',
 'pasta-skinka-artor',
 'pasta-ostsas-broccoli',
 'kyckling-majssoppa',
 'tomatsoppa-makaroner',
 'varma-mackor-svamp',
 'bakpotatis-skinkrora',
 'omelett-skinka-ost',
 'scones-naturella',
 'blabarsmuffins-vardag',
 'kladdkaka-kaffe',
 'pannacotta-vanilj-hallon',
 'chokladmousse-gradde',
 'flaskfile-senap-pasta',
 'flaskfile-tomat-mozzarella',
 'kotlett-purjograddsas',
 'kassler-ostsas-potatis',
 'hamburgare-bacon-dressing',
 'hamburgare-svampstuvning',
 'lovbiff-senapsfyllning',
 'lovbiffsgryta-paprika',
 'ryggbiff-pepparsas',
 'rostbiff-varm-smorgas',
 'hogrevsgryta-morot-graddfil',
 'kottfars-potatispanna',
 'kottbullar-tomatsas-pasta',
 'farsbiffar-senapsgraddsas',
 'farslada-pasta-ost',
 'kycklingfile-dragon',
 'kycklingfile-citronpasta',
 'kyckling-graddsas-artor',
 'kycklinglarfile-honung-senap',
 'kycklinglarfile-tomatgryta',
 'lax-purjograddsas',
 'lax-senap-honung',
 'laxgratang-broccoli',
 'torsk-kaviargraddsas',
 'torsk-bacon-artor',
 'kycklingrisgratang-broccoli',
 'kycklingpastagratang',
 'kyckling-vitlok-tunnbrod',
 'hel-kyckling-paprika-vitlok',
 'kycklingklubbor-barbecuesas',
 'torsk-curry-apple',
 'sej-tomat-purjogryta',
 'sej-osttacke',
 'kolja-citron-ugn',
 'rodspatta-rakfyllning',
 'sill-loksas-potatis',
 'rakpaj-dill',
 'fiskfarsbiffar-potatismos',
 'fiskgratang-curry',
 'korvgratinerad-pasta',
 'frukostkorv-pepparrot',
 'korv-potatismos-boston',
 'prinskorvspytt',
 'skink-broccolipaj',
 'kycklingpaj-purjo',
 'laxpaj-spenat',
 'potatispurjogratang-skinka',
 'pastagratang-skinka-tomat',
 'pasta-bacon-champinjon',
 'pasta-skinka-senap',
 'chokladmuffins-vardag',
 'appelmuffins-kanel',
 'bananmuffins-vardag',
 'hallonmuffins-vardag',
 'kokostoppar-vardag',
 'havrekakor-vardag',
 'syltkakor-hallon',
 'citron-sockerkaka',
 'kanelrutor-apple',
 'filmjolkslimpa-havre',
 'havrescones-russin',
 'ostfrallor-vardag',
 'kladdkaka-vit-choklad',
 'pannacotta-choklad',
 'chokladpudding-hemgjord',
 'ugnsapple-havre',
 'paron-smultacke',
 'barpaj-havre',
 'mannagrynspudding-bar',
 'risgrynsmellanmal-hallon',
 'banangrot-kanel',
 'hallonsmoothie-banan',
 'aggsmorgas-kaviar',
 'skinktoast-senap',
 'keso-frukt-havre',
 'pasta-tonfisk-majs',
 'pasta-rakor-citron-dill',
 'pasta-tomat-gradde',
 'pasta-kottfars-creme-fraiche',
 'aggsallad-potatis',
 'skinksallad-pasta',
 'kasslersallad-apple',
 'rakpasta-sallad-dill',
 'kycklingsallad-currydressing',
 'bakpotatis-tonfiskrora',
 'broccolisoppa-ostsmorgas',
 'kyckling-nudelsoppa-vardag',
 'potatis-ostsoppa',
 'blomkalsgratang-skinka',
 'rislada-skinka-artor',
 'fiskrisgryta-majs',
 'rakwrap-curry',
 'aggrora-skinkmacka',
 'tonfiskmacka-rora',
 'potatisomelett-ost',
 'makrillmacka-agg',
 'kottbullar-stuvade-makaroner',
 'kycklingpasta-majs',
 'kottfarssoppa-potatis',
 'hel-kyckling-citron-oregano',
 'spaghetti-kottfarssas-klassisk','lovbiff-pressad-potatis-pepparrot','lovbiff-tunnbrod-senapskram',
 'plankstek-vardag-bearnaise','entrecote-vitlokssmor-rostad-potatis','ryggbiff-loksky-potatis',
 'rostbiff-kramig-potatissallad','skinkschnitzel-artor-potatis','flaskkotlett-senapssas-potatis',
 'flaskfile-paprikasas-pasta','flaskfile-apple-timjan-ris','kassler-broccoligratang-ris',
 'falukorv-potatisplat-paprika','snabb-korvpasta-tomat','kottfars-ostfyllda-biffar-mos',
 'hogrevsgryta-lattol-potatis','cheeseburgare-lok-senapsdressing','kyckling-senapsgratang-potatis',
 'kycklinglarfile-citron-ris','hel-kyckling-apple-graddsas','kycklingspett-paprika-yoghurtsas',
 'kycklingschnitzel-potatis-artor','lax-dilltacke-potatis','sej-senapsgraddsas-ris','torsk-tomat-ostgratang',
];
const read = async file => JSON.parse(await readFile(file, 'utf8'));
let sourceSchema;
async function schema() {
 if (sourceSchema) return sourceSchema;
 const dir = await mkdtemp(join(tmpdir(), 'v8-a-schema-'));
 try {
  const source = (await readFile('src/lib/recipes.ts', 'utf8')).replace("from 'zod'", `from ${JSON.stringify(pathToFileURL(createRequire(pathToFileURL(join(process.cwd(),'package.json'))).resolve('zod')).href)}`);
  const file = join(dir, 'schema.mjs');
  await writeFile(file, ts.transpileModule(source, {compilerOptions: {target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.ES2022}}).outputText);
  const { recipeDocumentSchema } = await import(pathToFileURL(file).href);
  // The v8 brief omits nr; use all existing field rules and keep four portions.
  sourceSchema = recipeDocumentSchema.innerType().omit({nr:true});
  return sourceSchema;
 } finally { await rm(dir, {recursive:true, force:true}); }
}
export async function validateRecipe(recipe, existing = [], contract) {
 const r = (contract ?? await schema()).parse(recipe);
 if (!/^[a-z]+(?:-[a-z]+)*$/.test(r.slug)) throw Error('Ogiltig v8-slug: '+r.slug);
 if (existing.some(e => e.slug === r.slug || e.name.toLocaleLowerCase('sv') === r.name.toLocaleLowerCase('sv'))) throw Error('Dubblett: '+r.slug);
 const categories = new Set(JSON.parse(await readFile('data/recipes/dishes.json','utf8')).map(d=>d.category));
 if (!categories.has(r.category)) throw Error('Ny kategori: '+r.category);
 for (const v of [r.classic,r.lighter].filter(Boolean)) {
  if (r.serving_role === 'huvudratt' && (v.servings !== 4 || v.yield_unit !== 'portioner')) throw Error('Mat ska ge fyra portioner');
  if (/!|\bpoints\b|hoppa över (mat|måltid)|träna bort|ersätt.{0,15}mat.{0,15}vatten/i.test(v.steps.join(' ')+(v.summary??''))) throw Error('Otillåten recepttext');
 }
 if(r.lighter && (r.classic.servings!==r.lighter.servings || r.classic.yield_unit!==r.lighter.yield_unit)) throw Error('Olika portionsantal');
 return r;
}
export function webpDimensions(b) {
 if (b.length < 20 || b.toString('ascii',0,4)!=='RIFF' || b.toString('ascii',8,12)!=='WEBP' || b.readUInt32LE(4)+8!==b.length) throw Error('Ogiltig WebP');
 for (let offset=12;offset+8<=b.length;) {
  const type=b.toString('ascii',offset,offset+4), size=b.readUInt32LE(offset+4), at=offset+8;
  if(at+size>b.length)throw Error('Avbruten WebP');
  if(type==='VP8X' && size>=10) return [1+b.readUIntLE(at+4,3),1+b.readUIntLE(at+7,3)];
  if(type==='VP8 ' && size>=10 && b.subarray(at+3,at+6).equals(Buffer.from([0x9d,1,0x2a]))) return [b.readUInt16LE(at+6)&0x3fff,b.readUInt16LE(at+8)&0x3fff];
  if(type==='VP8L' && size>=5 && b[at]===0x2f){const n=b.readUInt32LE(at+1);return [(n&0x3fff)+1,((n>>>14)&0x3fff)+1];}
  offset=at+size+(size%2);
 }
 throw Error('WebP saknar bilddata');
}
export async function matchReadOnly(corpus, foods, request, ingredients) {
 const matches={}, queries=new Map();
 const adapter={rpc:async(name,p)=>{
  if(name==='match_food'){
   if(!queries.has(p.p_query))queries.set(p.p_query,request('rpc/match_food',p));
   return {data:await queries.get(p.p_query),error:null};
  }
  if(name==='apply_ingredient_match'){
   // Intercept this mutation locally: it must NEVER be sent to Supabase.
   matches[p.p_ingredient_id]=Object.fromEntries(Object.entries(p).filter(([k])=>k!=='p_ingredient_id').map(([k,v])=>[k.slice(2),v]));
   return {error:null};
  }
  throw Error('Förbjuden RPC: '+name);
 }};
 const raws=[...new Set(corpus.flatMap(r=>[r.classic,r.lighter].filter(Boolean).flatMap(v=>v.ingredients.map(i=>`${i.weight_g} g ${i.name}`))))];
 let cursor=0;
 await Promise.all(Array.from({length:6},async()=>{while(cursor<raws.length){const raw=raws[cursor++];await ingredients.matchIngredient(adapter,{id:raw,raw_text:raw});}}));
 const selected=new Set(Object.values(matches).map(m=>m.food_id).filter(Boolean));
 return {matches,foods:foods.filter(f=>selected.has(f.id))};
}
const planned = [
 ['kalvsylta-senap-potatis','Kalvsylta med senap och potatis'],['kolja-persiljesas','Kolja med persiljesås'],['rodspatta-citron-potatis','Rödspätta med citron och potatis'],['sill-graddfil-knackebrod','Sill med gräddfil och knäckebröd'],['rakor-agg-potatissallad','Räksallad med ägg och potatis'],
 ['fiskgratang-rakor-dill','Fiskgratäng med räkor och dill'],['laxburgare-dillsas','Laxburgare med dillsås'],['kycklinglarfile-svamp-pasta','Kycklinglårfilé med svamp och pasta'],['kycklingfile-bacon-purjo','Kycklingfilé med bacon och purjolök'],['hel-kyckling-paprika-vitlok','Hel kyckling med paprika och vitlök'],
 ['falukorv-ugn-senap-ost','Ugnsfalukorv med senap och ost'],['korvgryta-potatis-purjo','Korvgryta med potatis och purjolök'],['korvstroganoff-pasta','Krämig korvgryta med pasta'],['kassler-pasta-purjo','Kasslerpasta med purjolök'],['kottfarsrislada','Köttfärs- och rislåda'],
 ['kottfarspaj-tomat','Köttfärspaj med tomat'],['bacon-potatisgratang','Potatisgratäng med bacon'],['pasta-skinka-artor','Snabb pasta med skinka och ärtor'],['pasta-tonfisk-majs','Tonfiskpasta med majs'],['pasta-ostsas-broccoli','Pasta med ostsås och broccoli'],
 ['kyckling-majssoppa','Kyckling- och majssoppa'],['korvsoppa-rotfrukter','Korvsoppa med rotfrukter'],['tomatsoppa-makaroner','Tomatsoppa med makaroner'],['broccolisoppa-ostsmorgas','Broccolisoppa med ostsmörgås'],['aggsmorgas-kaviar','Äggsmörgås med kaviar'],
 ['skinktoast-senap','Skinktoast med senap'],['varma-mackor-svamp','Varma mackor med svampstuvning'],['bakpotatis-skinkrora','Bakad potatis med skinkröra'],['bakpotatis-tonfiskrora','Bakad potatis med tonfiskröra'],['omelett-skinka-ost','Omelett med skinka och ost'],
 ['mannagrynspudding-bar','Mannagrynspudding med bär'],['banangrot-kanel','Banangröt med kanel'],['risgrynsmellanmal-hallon','Risgrynsmellanmål med hallon'],['hallonsmoothie-banan','Hallon- och banansmoothie'],['scones-naturella','Naturella scones'],
 ['blabarsmuffins-vardag','Blåbärsmuffins'],['chokladmuffins-vardag','Chokladmuffins'],['appelmuffins-kanel','Äppelmuffins med kanel'],['kladdkaka-vit-choklad','Kladdkaka med vit choklad'],['kladdkaka-kaffe','Kladdkaka med kaffe'],
 ['pannacotta-vanilj-hallon','Vaniljpannacotta med hallon'],['chokladmousse-mjolkchoklad','Mjölkchokladmousse'],['chokladpudding-hemgjord','Hemgjord chokladpudding'],['ugnspankaka-apple','Ugnspannkaka med äpple'],['ugnspankaka-broccoli-ost','Ugnspannkaka med broccoli och ost'],
 ['flaskfile-senap-pasta','Fläskfilé med senap och pasta'],['flaskfile-tomat-mozzarella','Fläskfilé med tomat och mozzarella'],['kotlett-purjograddsas','Kotlett i purjolöksgräddsås'],['kassler-ostsas-potatis','Kassler med ostsås och potatis'],['hamburgare-bacon-dressing','Baconburgare med dressing'],
 ['hamburgare-svampstuvning','Hamburgare med svampstuvning'],['lovbiff-senapsfyllning','Senapsfylld lövbiff'],['lovbiffsgryta-paprika','Lövbiffsgryta med paprika'],['ryggbiff-pepparsas','Ryggbiff med pepparsås'],['rostbiff-varm-smorgas','Varm rostbiffsmörgås'],
 ['hogrevsgryta-morot-graddfil','Högrevsgryta med morot och gräddfil'],['kottfars-potatispanna','Köttfärs- och potatispanna'],['kottbullar-tomatsas-pasta','Köttbullar i tomatsås med pasta'],['farsbiffar-senapsgraddsas','Färsbiffar med senapsgräddsås'],['farslada-pasta-ost','Färslåda med pasta och ost'],
 ['kycklingfile-dragon','Kycklingfilé i dragonsås'],['kycklingfile-citronpasta','Kycklingfilé med citronpasta'],['kyckling-graddsas-artor','Kyckling i gräddsås med ärtor'],['kycklinglarfile-honung-senap','Kycklinglårfilé med honung och senap'],['kycklinglarfile-tomatgryta','Kycklinglårfilé i tomatgryta'],
 ['kycklingrisgratang-broccoli','Kyckling- och risgratäng med broccoli'],['kycklingpastagratang','Kycklingpastagratäng'],['kyckling-pitajtunnbrod','Kyckling i tunnbröd med vitlökssås'],['kyckling-grillspett-senap','Grillade kycklingspett med senap'],['kycklingklubbor-barbecuesas','Kycklingklubbor med egen barbecuesås'],
 ['lax-purjograddsas','Lax med purjolöksgräddsås'],['lax-senap-honung','Lax med senap och honung'],['laxgratang-broccoli','Laxgratäng med broccoli'],['lax-pytt-potatis','Laxpytt med potatis'],['laxmacka-aggrora','Laxsmörgås med äggröra'],
 ['torsk-kaviargraddsas','Torsk med kaviargräddsås'],['torsk-bacon-artor','Torsk med bacon och ärtor'],['torsk-curry-apple','Torsk i curry med äpple'],['sej-tomat-purjogryta','Sejgryta med tomat och purjolök'],['sej-osttacke','Sej med osttäcke'],
 ['kolja-citron-ugn','Ugnskolja med citron'],['rodspatta-rakfyllning','Rödspätta med räkfyllning'],['sill-loksas-potatis','Stekt sill med löksås'],['rakpaj-dill','Räkpaj med dill'],['fiskfarsbiffar-potatismos','Fiskfärsbiffar med potatismos'],
 ['fiskgratang-curry','Fiskgratäng med curry'],['korvgratinerad-pasta','Korv- och pastagratäng'],['frukostkorv-pepparrot','Frukostkorv med pepparrotssås'],['korv-potatismos-boston','Korv med mos och gurkröra'],['prinskorvspytt','Prinskorvspytt med ägg'],
 ['skink-broccolipaj','Skink- och broccolipaj'],['kycklingpaj-purjo','Kycklingpaj med purjolök'],['laxpaj-spenat','Laxpaj med spenat'],['potatispurjogratang-skinka','Potatis- och purjolöksgratäng med skinka'],['pastagratang-skinka-tomat','Pastagratäng med skinka och tomat'],
 ['pasta-bacon-champinjon','Pasta med bacon och champinjoner'],['pasta-skinka-senap','Pasta med skinka och senap'],['pasta-rakor-citron-dill','Räkpasta med citron och dill'],['pasta-tomat-gradde','Pasta med krämig tomatsås'],['pasta-kottfars-creme-fraiche','Krämig färspasta'],
 ['aggsallad-potatis','Äggsallad med potatis'],['skinksallad-pasta','Pastasallad med skinka'],['kasslersallad-apple','Kasslersallad med äpple'],['rakpasta-sallad-dill','Räkpastasallad med dill'],['kycklingsallad-currydressing','Kycklingsallad med currydressing'],
 ['ostfrallor-vardag','Ostfrallor'],['filmjolkslimpa-havre','Filmjölkslimpa med havre'],['havrescones-russin','Havrescones med russin'],['bananmuffins-vardag','Bananmuffins'],['hallonmuffins-vardag','Hallonmuffins'],
 ['kokostoppar-vardag','Kokostoppar'],['havrekakor-vardag','Havrekakor'],['syltkakor-hallon','Hallonsyltkakor'],['citron-sockerkaka','Citronkaka'],['kanelrutor-apple','Äppelrutor med kanel'],
 ['ugnsapple-havre','Ugnsäpplen med havresmul'],['paron-smultacke','Päron med smultäcke'],['barpaj-havre','Bärpaj med havre'],['pannacotta-choklad','Chokladpannacotta'],['chokladmousse-kvarg','Chokladmousse med kvarg'],
];
export async function run(args=process.argv.slice(2)) {
 const corpus=await Promise.all(SLUGS.map(slug=>read(`data/recipes/v8/${slug}.json`)));
 for(let i=0;i<corpus.length;i++)if(corpus[i].slug!==SLUGS[i])throw Error('Slug stämmer inte med filnamnet: '+SLUGS[i]);
 const existing=await Promise.all((await readdir('data/recipes')).filter(f=>f.endsWith('.json')&&f!=='dishes.json').map(f=>read('data/recipes/'+f)));
 const peers=await Promise.all((await readdir('data/recipes/v8')).filter(f=>f.endsWith('.json')&&!SLUGS.includes(f.slice(0,-5))).map(f=>read('data/recipes/v8/'+f)));
 if(new Set(corpus.map(r=>r.slug)).size!==corpus.length)throw Error('Duplicerade v8-a-sluggar');
 for(const r of corpus)await validateRecipe(r,[...existing,...peers,...corpus.filter(x=>x!==r)]);
 const {ingredients,points}=await productionModules();
 const hash=createHash('sha256').update(JSON.stringify(corpus)).digest('hex');
 const snapshotPath=args.includes('--snapshot')?args[args.indexOf('--snapshot')+1]:'/tmp/v8-a-audit.json';
 let snapshot;
 if(args.includes('--live')) {
  const env=Object.fromEntries((await readFile('.env','utf8')).split('\n').filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const ix=l.indexOf('=');return[l.slice(0,ix),l.slice(ix+1).trim().replace(/^['"]|['"]$/g,'')]}));
  const key=process.env.VITE_SUPABASE_ANON_KEY??env.VITE_SUPABASE_ANON_KEY;
  if(!key)throw Error('Anon-nyckel saknas');
  const headers={apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'};
  const request=async(path,body)=>{
   if(!['rpc/match_food','recipes?select=id,name&order=name','food_sources?select=slug,name,license,license_url,attribution,homepage_url,version'].includes(path)&&!path.startsWith('foods?select='))throw Error('Förbjuden nätverksoperation: '+path);
   const response=await fetch(`${BASE}/rest/v1/${path}`,{headers,method:body?'POST':'GET',...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});
   if(!response.ok)throw Error(`Läsning misslyckades: ${response.status} ${path}`);
   return response.json();
  };
  let foods=[],fetched_at;
  if(args.includes('--catalog'))({foods,fetched_at}=await read(args[args.indexOf('--catalog')+1]));
  else {
   for(let offset=0;;offset+=1000){const rows=await request(`foods?select=id,name,zero_point,food_categories(slug),food_sources(slug),food_nutrition(*)&order=id&offset=${offset}&limit=1000`);foods.push(...rows);if(rows.length<1000)break;}
   fetched_at=new Date().toISOString();
  }
  snapshot={base_url:BASE,engine:'v2',fetched_at,matched_at:new Date().toISOString(),corpus_sha256:hash,...await matchReadOnly(corpus,foods,request,ingredients),existing_recipes:await request('recipes?select=id,name&order=name'),sources:await request('food_sources?select=slug,name,license,license_url,attribution,homepage_url,version')};
  const selectedMetadata=[];
  for(let offset=0;offset<snapshot.foods.length;offset+=25)selectedMetadata.push(...await request(`foods?select=id,source_version,source_fetched_at&id=in.(${snapshot.foods.slice(offset,offset+25).map(f=>f.id).join(',')})`));
  const metadataById=new Map(selectedMetadata.map(f=>[f.id,f]));
  snapshot.foods=snapshot.foods.map(f=>({...f,...metadataById.get(f.id)}));
  await writeFile(snapshotPath,JSON.stringify(snapshot,null,2)+'\n');
 }else {
  snapshot=await read(snapshotPath);
  if(snapshot.corpus_sha256!==hash||snapshot.base_url!==BASE)throw Error('Föråldrad revisionsbild, kör --live');
 }
 for(const r of corpus)if(snapshot.existing_recipes?.some(e=>e.name.toLocaleLowerCase('sv')===r.name.toLocaleLowerCase('sv')))throw Error('Namn finns redan i publika databasen: '+r.name);
 const byId=new Map(snapshot.foods.map(f=>[f.id,f]));
 const results=corpus.map(r=>({slug:r.slug,classic:aggregate(r.classic,snapshot.matches,byId,points),lighter:r.lighter?aggregate(r.lighter,snapshot.matches,byId,points):null}));
 const unmatched=results.flatMap(r=>['classic','lighter'].filter(k=>r[k]?.unmatched_count).map(k=>({slug:r.slug,variant:k,lines:r[k].lines.filter(l=>!l.food_id&&l.weight_g!==0)})));
 const unexpected=[];
 for(const r of corpus)for(const v of [r.classic,r.lighter].filter(Boolean))for(const i of v.ingredients){
  const m=snapshot.matches[`${i.weight_g} g ${i.name}`],food=byId.get(m.food_id);
  if(food&&food.name.toLocaleLowerCase('sv')!==i.name.toLocaleLowerCase('sv'))unexpected.push({ingredient:i.name,food:food.name});
  if(food&&m.weight_g!==i.weight_g)throw Error('Fel matchad vikt: '+r.slug+' '+i.name);
 }
 const imageStatus=[];
 for(const r of corpus){
  const path=`media/recipes/${r.slug}.webp`;
  try {const b=await readFile(path);const dimensions=webpDimensions(b);if(dimensions[0]!==1024||dimensions[1]!==1024||b.length>=200000)throw Error(`Fel mått/storlek: ${dimensions} ${b.length}`);imageStatus.push('1024 × 1024, WebP < 200 kB');}
  catch(e){if(e.code==='ENOENT')imageStatus.push('Saknas');else throw e;}
 }
 const fmt=x=>x==null?'Okänt':x.toFixed(1).replace('.',',');
 const allComplete=corpus.length>=150&&!unmatched.length&&!unexpected.length&&!imageStatus.includes('Saknas');
 const promptFile='docs/recept/v8-a-lista.md';
 const old=await readFile(promptFile,'utf8').catch(()=> '');
 const prompts=old.includes('<!-- IMAGE_PROMPTS -->')?old.slice(old.indexOf('<!-- IMAGE_PROMPTS -->')):'';
 const report=`# v8-a · Vardag och svenska favoriter\n\n${corpus.length} nya grundrecept, ${results.filter(r=>r.lighter).length} lättare varianter. ${allComplete?'Målet om cirka 150 grundrecept är uppnått.':'Målet är cirka 150 grundrecept. Arbetet är inte färdigt.'} Inga befintliga recept, appfiler eller migrationer har ändrats.\n\nEgna formuleringar och uppskattade mängder, ingen provlagning. Råvikter avser ätlig del; hel kyckling har inköpsvikt med ben i stegen. Alla huvudrätter ger fyra portioner. Värden för bakverk och bröd med utbyte i bitar avser en bit eller skiva, inte hela satsen. Schema version 1 valideras med produktionsschemats befintliga fältregler, lokalt utan det äldre obligatoriska fältet nr.\n\n## Kontroll och beräkning\n\nKatalog läst ${snapshot.fetched_at}, match_food kontrollerat ${snapshot.matched_at}. Endast publika läsningar mot ${BASE}; apply_ingredient_match fångas lokalt och skickas aldrig till servern. ${Object.keys(snapshot.matches).length} unika ingrediensrader, ${snapshot.foods.length} valda katalogvaror. ${snapshot.existing_recipes?.length??'Okänt antal'} publika befintliga recept lästes för namnkontroll. ${results.filter(r=>r.classic.unmatched_count===0&&(!r.lighter||r.lighter.unmatched_count===0)).length}/${corpus.length} rätter med 0 omatchade ingredienser i samtliga varianter.\n\nPoäng beräknas med oförändrad produktionskod, v2, per ingrediensrad före portionsdelning. Näring är uppskattad från råvarorna; kryddor, vatten och buljong som parsern avsiktligt ignorerar räknas inte in. Bland annat buljongens salt underskattas därför. Fett och panering räknas fullt ut. Kalorier och poäng är beräkningar, inte provmätta värden.\n\nKorpus SHA-256: \`${hash}\`. Reproducerbar kontroll: \`node scripts/recipes/v8-a-check.mjs --live\`. Lokal revisionsbild sparas i \`/tmp/v8-a-audit.json\`; den innehåller inga nycklar och kan användas med \`--snapshot /tmp/v8-a-audit.json\` så länge korpusen inte ändras. Exakta råvarumatchningar finns även i tabellen nedan. Likvärdiga katalogträffar kan ge ett annat UUID vid senare ommatchning, trots samma namn.\n\n| Slug | Namn | Kategori | Måltid | Satsens utbyte | Poäng/portion eller bit klassisk / lättare | kcal/portion eller bit klassisk / lättare | Omatchade | Bildstatus teknisk |\n|---|---|---|---|---|---:|---:|---:|---|\n${corpus.map((r,i)=>{const a=results[i];return `| ${r.slug} | ${r.name} | ${r.category} | ${r.meal_type} | ${r.classic.servings} ${r.classic.yield_unit} | ${fmt(a.classic.per_serving.points)} / ${a.lighter?fmt(a.lighter.per_serving.points):'—'} | ${fmt(a.classic.per_serving.kcal)} / ${a.lighter?fmt(a.lighter.per_serving.kcal):'—'} | ${a.classic.unmatched_count} / ${a.lighter?.unmatched_count??'—'} | ${imageStatus[i]} |`;}).join('\n')}\n\n## Valda råvaror och attribution\n\nSLV-rader: Källa Livsmedelsverket (CC BY 4.0), version saknas där katalogen inte anger den. [Livsmedelsdatabasen](https://www.livsmedelsverket.se/livsmedel-och-innehall/naringsamne/livsmedelsdatabasen), [licens](https://creativecommons.org/licenses/by/4.0/). Viktio-rader: Viktio, egna uppgifter. Viktios poäng är beräknade separat från källans uppgifter.\n\n| Katalog-ID | Valt namn | Källa | Källversion |\n|---|---|---|---|\n${snapshot.foods.slice().sort((a,b)=>a.name.localeCompare(b.name,'sv')).map(f=>`| ${f.id} | ${f.name} | ${f.food_sources?.slug??'Okänd'} | ${f.source_version??'Saknas'} |`).join('\n')}\n\n### Matchning per råtext\n\n| Råtext | Valt katalog-ID | Matchad vikt g | Säkerhet |\n|---|---|---:|---|\n${Object.entries(snapshot.matches).sort(([a],[b])=>a.localeCompare(b,'sv')).map(([raw,m])=>`| ${raw} | ${m.food_id??'Avsiktligt ignorerad'} | ${m.weight_g??'Okänd'} | ${m.confidence} |`).join('\n')}\n\n## Fortsättning, planerat men inte påbörjat\n\n${allComplete?'Inga ytterligare recept återstår inom denna leverans om 150 grundrecept. Import, migration och publicering görs av v8-c/Claude efter granskning.':`Följande är planeringsförslag, inga färdiga recept. Kontrollera återigen mot befintliga och v8-b innan varje omgång.\n\n| Föreslagen slug | Planerad rätt | Status |\n|---|---|---|\n${planned.filter(([slug])=>!SLUGS.includes(slug)).map(([slug,name])=>`| ${slug} | ${name} | Ej påbörjad |`).join('\n')}`}\n\n## Driftsättning och kvarvarande verifiering\n\nIngen migration ingår. v8-c/Claude behöver lägga in dessa v8-filer i importflödet, skapa/granska sin migration och ladda upp bilderna till media/recipes innan publicering. Det befintliga receptschemat kräver nr; v8-importen måste uttryckligen hantera att det fältet saknas. Det gamla author/compute/migration-flödet läser fortfarande den fasta listan dishes.json och tar inte med v8 automatiskt. Kör inte author som ett v8-importsteg. Inga produktionsdata har skrivits.\n\nBildprompter och visuell granskning dokumenteras nedan. Tekniskt godkänd bild i tabellen betyder enbart filformat, dimensioner och storlek. Provlagning, verkligt svinn, appimport och publicering är inte verifierade av denna kontroll.\n\n${prompts}`;
 await writeFile(promptFile,report);
 console.log(JSON.stringify({recipes:corpus.length,lighter:results.filter(r=>r.lighter).length,unmatched,unexpected,imageMissing:corpus.filter((r,i)=>imageStatus[i]==='Saknas').map(r=>r.slug),results:results.map(r=>({slug:r.slug,classic:r.classic.per_serving,lighter:r.lighter?.per_serving}))},null,2));
 if(unmatched.length||unexpected.length||(!args.includes('--allow-missing-images')&&imageStatus.includes('Saknas')))process.exitCode=1;
 return {corpus,results,imageStatus,snapshot};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run();
