// Reuse production TypeScript without another runtime or writing to node_modules.
import ts from 'typescript';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
export async function productionModules() {
 const dir=await mkdtemp(join(tmpdir(),'viktio-recipes-runtime-'));
 try {
  const out=[];
  for(const path of ['supabase/functions/_shared/ingredients.ts','src/lib/points.ts']) {
   const source=await readFile(path,'utf8');
   const file=join(dir,`${out.length}.mjs`);
   await writeFile(file,ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText);
   out.push(await import(pathToFileURL(file).href));
  }
  return {ingredients:out[0],points:out[1]};
 } finally {await rm(dir,{recursive:true,force:true});}
}
