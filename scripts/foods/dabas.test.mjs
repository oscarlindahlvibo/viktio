import { afterEach, expect, it, vi } from 'vitest'
import { convert, fetchArticles, gtin } from './dabas.mjs'
import article from './fixtures/dabas/article.json'

const time = '2026-01-01T00:00:00.000Z'
afterEach(() => vi.unstubAllEnvs())

it('ger exakt viktio-food-v1 med svenska GS1-koder, kcal, nollor och källa', () => {
  expect(convert(article,time)).toStrictEqual({
    source:'dabas', external_id:'42', gtin:'07311631014223', name:'Testdryck',
    brand:'Test', quantity:'330 ml', net_amount:330, net_unit:'ml', basis:'100ml',
    kcal:43, protein_g:0.1, carbohydrate_g:10, sugar_g:9, fat_g:0,
    saturated_fat_g:0, fiber_g:0.4, salt_g:0.02,
    ingredients_sv:'Vatten, äpple', category_hint:'Drycker', image_url:null,
    license:'Dabas Webservice API – Allmänna villkor (källa: Dabas)',
    source_url:'https://www.dabas.com/productsheet/07311631014223', fetched_at:time
  })
})

it('bevarar okända värden och skiljer förpackning från näringsbas', () => {
  const a = structuredClone(article)
  a.GTIN = '07311631014224'
  a.Produktbladslank = 'https://www.dabas.com/productsheet/42'
  a.Nettoinnehall = [{Mängd:1,EnhetKod:'KGM'}]
  a.Naringsinfo[0].MattkvalificerarebasmangdKod = 'GRM'
  a.Naringsinfo[0].Naringsvarden = [{Kod:'FAT',Mangd:1,Enhetskod:'GRM'},
    {Kod:'SALTEQ',Mangd:5,Enhetskod:'MGM'}, {Kod:'ENER-',Mangd:120,Enhetskod:'KJO'}]
  expect(convert(a,time)).toMatchObject({gtin:null,basis:'100g',net_amount:1000,
    net_unit:'g',fat_g:1,kcal:null,salt_g:null,protein_g:null})
})

it('avvisar portioner, tillagade värden och saknad näring', () => {
  for (const change of [{Basmangdsdeklaration:30},{TillagningsstatusKod:'PREPARED'},{Naringsvarden:[]}])
    expect(convert({...article,Naringsinfo:[{...article.Naringsinfo[0],...change}]},time)).toBeNull()
})

it('kontrollerar längd, nollor och kontrollsiffra', () => {
  expect(gtin('7311631014223')).toBe('7311631014223')
  expect(gtin('036000291452')).toBe('0036000291452')
  for (const value of ['0000000000000','123','7311631014224',null]) expect(gtin(value)).toBeNull()
})

it('läser GTIN-listan och skriver ett svar per unik kod utan nyckel', async () => {
  vi.stubEnv('DABAS_API_KEY','fake+token')
  const rows = []
  const paths = []
  await fetchArticles(['--all'],row => rows.push(row),async url => {
    paths.push(url.pathname)
    expect(url.searchParams.get('apikey')).toBe('fake+token')
    return Response.json(paths.length === 1 ? [{GTIN:article.GTIN},{GTIN:article.GTIN}] : article)
  })
  expect(paths).toEqual(['/DABASService/V2/articles/json','/DABASService/V2/article/gtin/07311631014223/json'])
  expect(rows.map(r => r.article)).toEqual([article])
  expect(JSON.stringify(rows)).not.toContain('fake')
})

it('stoppar utan nyckel och döljer fel och ekade nycklar', async () => {
  vi.stubEnv('DABAS_API_KEY','')
  const write = vi.fn()
  await expect(fetchArticles([article.GTIN],write,vi.fn())).rejects.toThrow('saknas')
  vi.stubEnv('DABAS_API_KEY','fake+token')
  for (const request of [url => { throw Error(url.href) },url => Response.json({...article,url:url.href})])
    await expect(fetchArticles([article.GTIN],write,request)).rejects.toThrow(/^Dabas-anrop misslyckades\./)
  expect(write).not.toHaveBeenCalled()
})
