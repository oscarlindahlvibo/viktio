import { lstat, readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const mediaRoot = fileURLToPath(new URL('../../media/', import.meta.url));

async function listFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(path));
    else if (entry.isFile() && entry.name.endsWith('.webp')) files.push(path);
    else throw new Error(`Förväntade en WebP-fil eller mapp vid ${relative(mediaRoot, path)}`);
  }
  return files;
}

async function main() {
  const [folder, ...extra] = process.argv.slice(2);
  if (!folder || !/^[a-z0-9][a-z0-9_-]*$/i.test(folder) || extra.length) {
    throw new Error('Användning: node scripts/media/upload.mjs <mapp>');
  }

  const { SUPABASE_URL, SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    throw new Error('Ange SUPABASE_URL och SERVICE_ROLE_KEY i miljön.');
  }

  const directory = join(mediaRoot, folder);
  if (!(await lstat(directory)).isDirectory()) throw new Error(`Förväntade en vanlig mapp vid media/${folder}.`);
  const files = (await listFiles(directory)).sort();
  if (!files.length) throw new Error(`Inga WebP-filer i media/${folder}.`);

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const bucket = supabase.storage.from('media');
  for (const file of files) {
    const objectPath = relative(mediaRoot, file).split(sep).join('/');
    const { error } = await bucket.upload(objectPath, await readFile(file), {
      upsert: true,
      contentType: 'image/webp',
    });
    if (error) throw new Error(`Uppladdningen av ${objectPath} misslyckades: ${error.message}`);
    console.log(objectPath);
  }
  console.log(`Uppladdade ${files.length} bilder till media.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
