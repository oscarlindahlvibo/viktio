// Kör från repots rot med Node 22.18+. Endast läsning mot Supabase.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { compute, readCorpus } from './compute.mjs'
import { recipeDocumentSchema } from '../../src/lib/recipes.ts'

const all = await readCorpus()
const corpus = all.filter(r => r.slug.startsWith('lchf-dag-'))
assert(corpus.length)
for (const r of corpus) {
  const {slug, classic} = r
  assert(/^lchf-dag-[a-z]+(-[a-z]+)*$/.test(slug))
  assert(!('nr' in r) && r.lighter === null && classic.servings === 4)
  recipeDocumentSchema.parse({...r, nr: 1})
  assert(!classic.steps.join('').includes('!'))
  assert.equal(all.filter(x => x.slug === slug || x.slug === slug+'-lattare' || x.name === r.name).length, 1, slug)
  const b = await readFile('media/recipes/'+slug+'.webp')
  assert(b.length < 200000 && b.toString('ascii',8,16)==='WEBPVP8 ')
  assert.equal(b.readUInt16LE(26),1024)
  assert.equal(b.readUInt16LE(28),1024)
}
const results = await compute({corpus,live:true,persist:false})
console.log('# LCHF-recept för dagens måltider – v9-c\n\nAlla värden gäller en av fyra portioner. Beräknade med compute.mjs och den publika katalogen. Bilderna är granskade WebP-filer på 1024 × 1024 pixlar under 200 kB.\n\n| Slug | Namn | Kategori | Måltid | Kolhydrater (g) | Protein (g) | Poäng | Bild |\n|---|---|---|---|---:|---:|---:|---|')
for (const [i,{slug,name,classic}] of results.entries()) {
  const {category,meal_type} = corpus[i]
  const {carbohydrate_g,protein_g,points} = classic.per_serving
  if (classic.unmatched_count || ![carbohydrate_g,protein_g,points].every(Number.isFinite) || carbohydrate_g > 10) {
    console.error(slug,classic.per_serving,classic.lines.filter(l=>l.confidence==='unmatched').map(l=>l.raw_text))
    process.exitCode = 1
  }
  console.log('| '+[slug,name,category,meal_type,...[carbohydrate_g,protein_g,points].map(x=>String(x).replace('.',',')),'Granskad'].join(' | ')+' |')
}
