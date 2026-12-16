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
