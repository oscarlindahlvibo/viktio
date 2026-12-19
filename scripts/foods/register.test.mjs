import { describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeGtin, validateFood } from './format.mjs';
import { merge, mergeGroup, qualityErrors } from './merge.mjs';
import { sql } from './import.mjs';

const dir = fileURLToPath(new URL('./fixtures/merge/', import.meta.url));
const [off, dabas] = (await readFile(join(dir,'sample/items.ndjson'),'utf8')).trim().split('\n').map(JSON.parse);

describe('viktio-food-v1', () => {
  it('kontrollerar GTIN-8, UPC, EAN och GTIN-14', () => {
    expect(normalizeGtin('96385074')).toBe('0000096385074');
    expect(normalizeGtin('036000291452')).toBe('0036000291452');
    expect(normalizeGtin('04006381333931')).toBe(off.gtin);
    expect(normalizeGtin('10012345000017')).toBe('10012345000017');
    for (const bad of [null, '', '00000000', '4006381333932', 'abcd96385074']) expect(normalizeGtin(bad)).toBeNull();
  });
  it('skiljer på noll, null och felaktiga fält', () => {
    expect(validateFood(off)).toEqual([]);
    expect(validateFood({...off, kcal:-1, name:' ', brand:undefined, source_url:'javascript:x', fetched_at:'x'}).sort())
      .toEqual(['brand','fetched_at','kcal','name','source_url']);
  });
  it('spårar reservvärden och blandar inte baser', () => {
    const row = mergeGroup([off, {...dabas,kcal:null}, {...off,source:'validoo',brand:'B',basis:'100g',kcal:55}]);
    expect(row).toMatchObject({name:'Testdryck',brand:'B',kcal:60,quality:'approved'});
    expect(row.field_sources.records[row.field_sources.kcal].source).toBe('openfoodfacts');
    expect(row.conflicts).toContain('basis');
  });
  it('kontrollerar gränsvärden och ofullständiga makron', () => {
    const row = {...off,kcal:100,protein_g:10,carbohydrate_g:0,fat_g:5,salt_g:100};
    expect(qualityErrors(row)).toEqual([]);
    expect(qualityErrors({...row, kcal:101})).toContain('energy');
    expect(qualityErrors({...row, protein_g:null})).toContain('missing_macros');
    expect(qualityErrors({...row, basis:'100g',protein_g:96})).toContain('macros');
    expect(qualityErrors({...row, kcal:0,protein_g:0,fat_g:0})).toEqual([]);
  });
  it('skriver rapport, filtrerar avslag och delar SQL vid 1000', async () => {
    const output = await mkdtemp(join(tmpdir(),'viktio-register-'));
    try {
      expect(await merge(dir,output)).toMatchObject({input:8,duplicates:1,conflicts:1,rejectedRows:3,rejectedGroups:1,approved:3});
      const file = join(output,'register.ndjson');
      const chunks = [];
      for await (const chunk of sql(file)) chunks.push(chunk);
      expect(chunks[1]).toContain("O''Brien");
      expect(chunks[1]).not.toContain('5012345678900');
      expect(chunks[1]).toContain('f.created_by IS NULL');
      const item = mergeGroup([off]);
      await writeFile(file,(JSON.stringify(item)+'\n').repeat(1001));
      const blocks = [];
      for await (const chunk of sql(file)) blocks.push(chunk);
      expect(blocks).toHaveLength(3);
      expect(blocks[1].match(/"gtin":/g)).toHaveLength(1000);
      expect(blocks[2].match(/"gtin":/g)).toHaveLength(1);
    } finally { await rm(output,{recursive:true,force:true}); }
  });
});
