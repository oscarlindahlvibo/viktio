import { expect, it, vi } from 'vitest';
import { createFoodSearchHandler } from '../food-search-handler';
const request=(body:unknown)=>new Request('https://example.test/food-search',{method:'POST',headers:{Authorization:'Bearer user'},body:JSON.stringify(body)});
it.each([{barcode:'123'},{q:'mjölk'}])('returns 502 and a Swedish error on upstream HTTP errors and timeouts: %j', async body=>{
  for(const fetcher of [vi.fn().mockResolvedValue(new Response('',{status:500})),vi.fn().mockRejectedValue(new DOMException('timeout','TimeoutError'))]) {
    const response=await createFoodSearchHandler(async()=>[],fetcher)(request(body));
    expect(response.status).toBe(502); expect((await response.json()).error).toMatch('Kunde inte söka');
  }
});
it('a successful empty search remains 200 and locals keep their database IDs',async()=>{
  const local=vi.fn().mockResolvedValue([{id:'database-id',name:'Mjölk',barcode:'123'}]);
  const handler=createFoodSearchHandler(local,vi.fn().mockImplementation(async()=>Response.json({hits:[]})));
  const response=await handler(request({q:'mjölk'}));
  expect(response.status).toBe(200);expect((await response.json()).results[0].id).toBe('database-id');
  expect(local).toHaveBeenCalledWith('mjölk','Bearer user');
});
it('keeps OFF null nutrients and provenance and deduplicates local barcodes',async()=>{
  const p={code:'123',product_name:'Mjölk',last_modified_t:123,nutriments:{'energy-kcal_100g':50}};
  const handler=createFoodSearchHandler(async()=>[],vi.fn().mockImplementation(async()=>Response.json({hits:[p]})));
  const response=await handler(request({q:'mjölk'}));
  expect((await response.json()).results).toEqual([expect.objectContaining({fiber_g:null,source_version:'123',source_fetched_at:expect.any(String)})]);
  const duplicate=createFoodSearchHandler(async()=>[{id:'local',barcode:'123'}],vi.fn().mockImplementation(async()=>Response.json({hits:[p]})));
  expect((await (await duplicate(request({q:'mjölk'}))).json()).results).toHaveLength(1);
});
it('does not request OFF when the local result page is full',async()=>{
  const fetcher=vi.fn();
  const handler=createFoodSearchHandler(async()=>Array.from({length:30},(_,i)=>({id:String(i)})),fetcher);
  expect((await handler(request({q:'mjölk'}))).status).toBe(200);expect(fetcher).not.toHaveBeenCalled();
});
it('keeps local hits when Open Food Facts fails and uses the countries filter',async()=>{
  const fetcher=vi.fn().mockResolvedValue(new Response('',{status:400}));
  const handler=createFoodSearchHandler(async()=>[{id:'local',name:'Kvarg',barcode:null}],fetcher);
  const response=await handler(request({q:'kvarg'}));
  expect(response.status).toBe(200);
  const body=await response.json();
  expect(body.results.map((r:{id:string})=>r.id)).toEqual(['local']);
  expect(body.partial).toBe(true);
  expect(decodeURIComponent(String(fetcher.mock.calls[0][0]))).toContain('countries:"en:sweden"');
});
it('falls back to the global search when the Sweden-filtered search fails',async()=>{
  const fetcher=vi.fn()
    .mockResolvedValueOnce(new Response('',{status:400}))
    .mockImplementationOnce(async()=>Response.json({hits:[{code:'9',product_name:'Kvarg',nutriments:{'energy-kcal_100g':60}}]}));
  const response=await createFoodSearchHandler(async()=>[],fetcher)(request({q:'kvarg'}));
  expect(response.status).toBe(200);
  expect((await response.json()).results).toHaveLength(1);
});
it('finds brand plus name queries through a loose OFF search and cleans brand prefixes',async()=>{
  const hit=(code:string,product_name:string,brands:string[])=>({code,product_name,brands,nutriments:{'energy-kcal_100g':70}});
  const fetcher=vi.fn().mockImplementation(async(url:string)=>{
    const q=new URL(url).searchParams.get('q')??'';
    if(!q.includes(' OR ')) return Response.json({hits:[]});
    return Response.json({hits:[hit('1','Fil Jordgubb',['xx:arla']),hit('2','Mjölk',['xx:arla']),hit('3','Jordgubbssylt',['xx:other'])]});
  });
  const body=await (await createFoodSearchHandler(async()=>[],fetcher)(request({q:'Arla fil jordgubb'}))).json();
  expect(body.results.map((r:{name:string})=>r.name)).toEqual(['Fil Jordgubb']);
  expect(body.results[0].brand).toBe('arla');
});
