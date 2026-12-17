import { readdir, readFile } from 'node:fs/promises';

const directory = new URL('../../data/exercises/', import.meta.url);
const files = (await readdir(directory)).filter((file) => file.endsWith('.json')).sort();
const exercises = await Promise.all(files.map(async (file) => JSON.parse(await readFile(new URL(file, directory), 'utf8'))));

const columns = {
  slug: 'text',
  name: 'text',
  category: 'text',
  muscle_group: 'text',
  equipment: 'text',
  location: 'text',
  level: 'text',
  met: 'numeric',
  description: 'text',
  instructions: 'text[]',
  images: 'text[]',
  primary_muscles: 'text[]',
  secondary_muscles: 'text[]',
  common_mistakes: 'text[]',
  easier_variant: 'text',
  harder_variant: 'text',
  image_source: 'text',
  image_license: 'text',
};
const columnNames = Object.keys(columns);
const rows = exercises.map((exercise) => {
  const values = { ...exercise, equipment: exercise.equipment.join(' / ') };
  return Object.fromEntries(columnNames.map((column) => [column, values[column]]));
});

const delimiter = '$exercise_catalog$';
const data = rows.map((row) => JSON.stringify(row)).join(',\n');
if (data.includes(delimiter)) throw new Error('Byt SQL-avgränsare för övningskatalogen.');

process.stdout.write(`-- Genererad från data/exercises. Se docs/ovningar/schema.md.
ALTER TABLE public.exercises
  ADD COLUMN IF NOT EXISTS images text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS primary_muscles text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS secondary_muscles text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS common_mistakes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS easier_variant text,
  ADD COLUMN IF NOT EXISTS harder_variant text,
  ADD COLUMN IF NOT EXISTS image_source text,
  ADD COLUMN IF NOT EXISTS image_license text;

INSERT INTO storage.buckets (id, name, public)
VALUES ('media', 'media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS media_exercises_public_read ON storage.objects;
CREATE POLICY media_exercises_public_read ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'media');

-- De restriktiva policyerna skyddar media även om andra bucketer har breda skrivpolicyer.
DROP POLICY IF EXISTS media_exercises_restrict_insert ON storage.objects;
CREATE POLICY media_exercises_restrict_insert ON storage.objects AS RESTRICTIVE
  FOR INSERT TO public WITH CHECK (bucket_id <> 'media' OR current_user = 'service_role');

DROP POLICY IF EXISTS media_exercises_restrict_update ON storage.objects;
CREATE POLICY media_exercises_restrict_update ON storage.objects AS RESTRICTIVE
  FOR UPDATE TO public USING (bucket_id <> 'media' OR current_user = 'service_role')
  WITH CHECK (bucket_id <> 'media' OR current_user = 'service_role');

DROP POLICY IF EXISTS media_exercises_restrict_delete ON storage.objects;
CREATE POLICY media_exercises_restrict_delete ON storage.objects AS RESTRICTIVE
  FOR DELETE TO public USING (bucket_id <> 'media' OR current_user = 'service_role');

DROP POLICY IF EXISTS media_exercises_service_write ON storage.objects;
CREATE POLICY media_exercises_service_write ON storage.objects
  FOR ALL TO service_role USING (bucket_id = 'media') WITH CHECK (bucket_id = 'media');

INSERT INTO public.exercises (
  ${columnNames.join(', ')}
)
SELECT *
FROM json_to_recordset(${delimiter}
[
${data}
]
${delimiter}::json) AS catalog (
  ${Object.entries(columns).map(([name, type]) => `${name} ${type}`).join(',\n  ')}
)
ON CONFLICT (slug) DO UPDATE SET
  ${columnNames.filter((name) => name !== 'slug').map((name) => `${name} = EXCLUDED.${name}`).join(',\n  ')};
`);
