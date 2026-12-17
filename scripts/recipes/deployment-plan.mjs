// Read-only production check. Outputs request bodies for Claude to execute separately after review.
import { readFile } from 'node:fs/promises';
import { readCorpus, BASE } from './compute.mjs';
const corpus=await readCorpus();
const expected=new Map(corpus.flatMap(r=>['classic','lighter'].filter(k=>r[k]).map(k=>[r.slug+(k==='lighter'?'-lattare':''),{base_slug:r.slug,kind:k,name:r.name,servings:r[k].servings}])));
const env=Object.fromEntries((await readFile('.env','utf8')).split('\n').filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const i=l.indexOf('=');return[l.slice(0,i),l.slice(i+1).trim().replace(/^['"]|['"]$/g,'')]}));
const key=process.env.VITE_SUPABASE_ANON_KEY??env.VITE_SUPABASE_ANON_KEY;
if(!key)throw Error('Anon-nyckel saknas');
const headers={apikey:key,Authorization:`Bearer ${key}`};
let rows=[];
for(let offset=0;;offset+=1000){
 const r=await fetch(`${BASE}/rest/v1/recipes?select=id,slug,name,variant_of,variant_kind,servings,unmatched_count,image_url,total_points,engine_version_id&slug=not.is.null&order=slug&offset=${offset}&limit=1000`,{headers});
 if(!r.ok)throw Error('Kunde inte läsa recept: '+r.status);
 const batch=await r.json();rows.push(...batch);if(batch.length<1000)break;
}
rows=rows.filter(r=>expected.has(r.slug));
if(rows.length!==expected.size)throw Error(`Förväntade ${expected.size} nya recept, hittade ${rows.length}. Körs efter 0017.`);
const bySlug=new Map(rows.map(r=>[r.slug,r]));
for(const r of rows){const e=expected.get(r.slug);
 if(r.name!==e.name||r.servings!==e.servings||r.variant_kind!==e.kind||r.image_url!==`${BASE}/storage/v1/object/public/media/recipes/${e.base_slug}.webp`)throw Error('Metadata avviker: '+r.slug);
 if(e.kind==='lighter'&&r.variant_of!==bySlug.get(e.base_slug).id)throw Error('Fel variantkoppling: '+r.slug);
}
if(process.argv.includes('--verify')){
 const bad=rows.filter(r=>r.unmatched_count!==0);
 if(bad.length)throw Error('Behöver ommatchning: '+bad.map(r=>r.slug).join(', '));
 const r=await fetch(`${BASE}/rest/v1/point_engine_versions?select=id,version&is_active=eq.true`,{headers});
 if(!r.ok)throw Error('Kunde inte läsa aktiv motor');const active=(await r.json())[0];
 if(active?.version!=='v2'||rows.some(r=>r.engine_version_id!==active.id))throw Error('Recept och aktiv v2-motor stämmer inte överens');
 console.log(JSON.stringify({verified_recipes:rows.length,unmatched:0,engine:'v2'},null,2));
}else console.log(JSON.stringify(rows.map(r=>({slug:r.slug,recipe_id:r.id,rematch:true})),null,2));
