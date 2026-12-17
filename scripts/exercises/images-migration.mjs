// Writes a migration that points each exercise at its uploaded start/end illustrations.
// usage: node scripts/exercises/images-migration.mjs <media-dir> <out.sql>
import { readdir } from 'node:fs/promises';
import { writeFile } from 'node:fs/promises';
const [dir = 'media/exercises', out] = process.argv.slice(2);
const base = 'https://supabase.viktio.vibogruppen.se/storage/v1/object/public/media/exercises';
const files = new Set((await readdir(dir)).filter((f) => f.endsWith('.webp')));
const slugs = [...new Set([...files].map((f) => f.replace(/-[01]\.webp$/, '')))].filter((s) => files.has(`${s}-0.webp`)).sort();
const q = (s) => `'${s.replaceAll("'", "''")}'`;
const rows = slugs.map((s) => {
  const imgs = [0, 1].filter((i) => files.has(`${s}-${i}.webp`)).map((i) => q(`${base}/${s}-${i}.webp`));
  return `(${q(s)},ARRAY[${imgs.join(',')}]::text[])`;
});
const sql = `-- Egna AI-genererade illustrationer (start- och slutläge) för övningskatalogen.
-- Genererad av scripts/exercises/images-migration.mjs från ${slugs.length} övningar.
UPDATE public.exercises e SET images=v.images,
  image_source='Viktio, egen illustration (AI-genererad)', image_license='Viktio, alla rättigheter'
FROM (VALUES
 ${rows.join(',\n ')}
) v(slug,images) WHERE e.slug=v.slug;
`;
if (out) await writeFile(out, sql); else process.stdout.write(sql);
console.error(`${slugs.length} övningar, ${slugs.filter((s) => files.has(`${s}-1.webp`)).length} med två bilder`);
