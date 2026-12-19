// Dabas WebApi v1, DABASService/V2. See docs/kost/kallor-utredning.md.
import { mkdir, open, rename } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const dir = '/tmp/viktio-foods/dabas'
const clean = value => typeof value === 'string' && value.trim() || null
const number = value => Number.isFinite(value) && value >= 0 ? value : null
const units = new Map([['GRM',['g',1]], ['KGM',['g',1000]], ['MLT',['ml',1]],
  ['LTR',['ml',1000]], ['CLT',['ml',10]], ['DLT',['ml',100]]])
const nutrients = new Map(Object.entries({
  'PRO-': 'protein_g', PRO: 'protein_g', PROT: 'protein_g', CHOAVL: 'carbohydrate_g', 'SUGAR-': 'sugar_g', SUGAR: 'sugar_g',
  FAT: 'fat_g', FASAT: 'saturated_fat_g', FIBTG: 'fiber_g', SALTEQ: 'salt_g'
}))

export function gtin(value) {
  const digits = clean(value)
  if (!/^(?:\d{8}|\d{12,14})$/.test(digits)) return null
  const sum = [...digits].reverse().reduce((s,d,i) => s + Number(d)*(i%2 ? 3 : 1), 0)
  return sum % 10 || !sum ? null : digits.padStart(13,'0')
}

function nutrition(article) {
  const result = { kcal: null, ...Object.fromEntries([...nutrients.values()].map(k => [k,null])) }
  const info = article.Naringsinfo?.find(n =>
    n.Basmangdsdeklaration === 100 && ['GRM','MLT'].includes(n.MattkvalificerarebasmangdKod)
    && (!n.TillagningsstatusKod || n.TillagningsstatusKod === 'UNPREPARED')
    && n.Naringsvarden?.length)
  if (!info) return null
  for (const n of info.Naringsvarden) {
    if (number(n.Mangd) === null) continue
    if (['ENER-','ENER','ENERC','ENER_KCAL'].includes(n.Kod) && n.Enhetskod === 'E14')
      result.kcal = n.Mangd
    const key = nutrients.get(n.Kod)
    if (key && n.Enhetskod === 'GRM') result[key] = n.Mangd
  }
  if (Object.values(result).every(v => v === null)) return null
  return { basis: info.MattkvalificerarebasmangdKod === 'GRM' ? '100g' : '100ml', ...result }
}

export function convert(article, fetched_at) {
  const name = clean(article.Produktnamn) || clean(article.Artikelbenamning)
  const values = nutrition(article)
  if (!name || !values || !Number.isSafeInteger(article.ARIDENT) || article.ARIDENT <= 0) return null
  const code = gtin(article.GTIN)
  const net = article.Nettoinnehall?.find(n => number(n.Mängd) && units.has(n.EnhetKod))
  const [net_unit, factor] = units.get(net?.EnhetKod) || [null,null]
  const net_amount = net ? Number((net.Mängd * factor).toPrecision(12)) : null
  const sheet = clean(article.Produktbladslank)
  const source_url = /^https:\/\/(www\.)?dabas\.com\//i.test(sheet) ? sheet :
    code && 'https://www.dabas.com/productsheet/' + code.padStart(14,'0')
  if (!source_url) return null
  return {
    source: 'dabas', external_id: String(article.ARIDENT), gtin: code, name,
    brand: clean(article.Varumarke?.Varumarke),
    quantity: clean(article.T4305_BeskrivningNettoinnehall) || (net && net_amount + ' ' + net_unit) || null,
    net_amount, net_unit, ...values,
    ingredients_sv: article.Ingredienser?.map(i => clean(i.Beskrivning)).filter(Boolean).join(', ') || null,
    category_hint: clean(article.Artikelkategori), image_url: null,
    license: 'Dabas Webservice API – Allmänna villkor (källa: Dabas)',
    source_url, fetched_at: new Date(fetched_at).toISOString()
  }
}

export async function fetchArticles(ids, write, request = fetch) {
  const key = process.env.DABAS_API_KEY
  if (!key) throw Error('DABAS_API_KEY saknas')
  async function get(path) {
    const url = new URL('https://api.dabas.com/DABASService/V2/' + path + '/json')
    url.searchParams.set('apikey', key)
    try {
      const response = await request(url, { redirect:'error', signal: AbortSignal.timeout(60000) })
      if (!response.ok) throw Error()
      const body = await response.text()
      if (body.includes(key) || body.includes(encodeURIComponent(key)) || body.includes(url.search.slice(8))) throw Error()
      return JSON.parse(body)
    } catch {
      throw Error('Dabas-anrop misslyckades. Kontrollera åtkomst och anropsgräns.')
    }
  }
  const all = ids.length === 1 && ids[0] === '--all'
  if (!ids.length || (!all && !ids.every(gtin))) throw Error('Ange giltiga GTIN eller --all')
  const codes = all ? (await get('articles')).map(item => item.GTIN).filter(gtin) : ids
  if (!codes.length) throw Error('Tom GTIN-lista')
  let pause = all
  for (const code of new Set(codes.map(c => gtin(c).padStart(14,'0')))) {
    if (pause) await delay(1000)
    pause = true
    const article = await get('article/gtin/' + code)
    if (gtin(article?.GTIN)?.padStart(14,'0') !== code || !Number.isInteger(article.ARIDENT))
      throw Error('Oväntat artikelsvar')
    await write({ article, fetched_at: new Date().toISOString() })
  }
}

async function main([command,...args]) {
  if (!['fetch','convert'].includes(command)) throw Error('Använd fetch GTIN … | fetch --all | convert')
  await mkdir(dir,{recursive:true})
  const raw = dir + '/raw.ndjson'
  const output = command === 'fetch' ? raw : dir + '/dabas.ndjson'
  const temp = output + '.' + process.pid
  const file = await open(temp,'wx',0o600)
  let written = 0, skipped = 0
  async function write(row) {
    await file.writeFile(JSON.stringify(row) + '\n')
    written++
  }
  try {
    if (command === 'fetch') await fetchArticles(args,write)
    else {
      const lines = createInterface({input:createReadStream(raw),crlfDelay:Infinity})
      for await (const line of lines) {
        const {article,fetched_at} = JSON.parse(line)
        const row = convert(article,fetched_at)
        if (row) await write(row)
        else skipped++
      }
    }
  } finally { await file.close() }
  console.log({written,skipped})
  if (!written) throw Error('Inga rader att spara')
  await rename(temp,output)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch(error => {
    console.error(process.argv[2] === 'fetch' ? error.message : 'Kontrollera kommando och raw.ndjson')
    process.exitCode = 1
  })
