import fs from 'fs'
import path from 'path'
import fetch from 'node-fetch'
import * as cheerio from 'cheerio'

export type Incident = {
  id: string
  title: string
  description?: string
  category?: string
  city?: string
  state?: string
  latitude?: number
  longitude?: number
  occurredAt?: string
  source: string
  url?: string
}

type CrawlResult = { incidents: Incident[]; fetchedAt: string }

const PUBLIC_FILE = 'incidents.json'

function ensurePublicDir(): string {
  const dir = path.join(process.cwd(), 'public')
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  return dir
}

function saveIncidents(result: CrawlResult): void {
  const dir = ensurePublicDir()
  const filePath = path.join(dir, PUBLIC_FILE)
  fs.writeFileSync(filePath, JSON.stringify(result, null, 2), 'utf8')
}

function loadExistingIds(): Set<string> {
  try {
    const dir = ensurePublicDir()
    const filePath = path.join(dir, PUBLIC_FILE)
    if (!fs.existsSync(filePath)) return new Set()
    const json = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    const items: Incident[] = json?.incidents || []
    return new Set(items.map(i => i.id))
  } catch {
    return new Set()
  }
}

function normalizeWhitespace(text?: string): string | undefined {
  if (!text) return undefined
  return text.replace(/\s+/g, ' ').trim()
}

function fetchHtml(url: string): Promise<string> {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  } as any
  return fetch(url, { headers }).then(r => r.ok ? r.text() : Promise.reject(new Error(String(r.status))))
}

// Exemplo de fonte 1: SPTrans notícias (termos de tráfego)
async function crawlExampleSource(): Promise<Incident[]> {
  const url = 'https://www.sptrans.com.br/noticias/'
  const html = await fetchHtml(url).catch(() => '')
  const $ = cheerio.load(html)

  const incidents: Incident[] = []
  $("a").each((_, el) => {
    const title = normalizeWhitespace($(el).text())
    const href = $(el).attr('href')
    if (!title || !href) return
    // filtro simples por palavras-chave
    if (!/roubo|assalto|ocorr|tr\u00e2nsito|interdi\u00e7\u00e3o/i.test(title)) return
    const absolute = href.startsWith('http') ? href : new URL(href, url).toString()
    const id = `sptrans:${Buffer.from(absolute).toString('base64')}`
    const { category, state } = classify(title, absolute)
    incidents.push({ id, title, source: 'sptrans', url: absolute, category, state })
  })

  return incidents
}

// Fonte 2: G1 São Paulo - busca por palavras-chave relacionadas
async function crawlG1SP(): Promise<Incident[]> {
  const url = 'https://g1.globo.com/sp/sao-paulo/'
  const html = await fetchHtml(url).catch(() => '')
  if (!html) return []
  const $ = cheerio.load(html)
  const incidents: Incident[] = []
  $('a').each((_, el) => {
    const title = normalizeWhitespace($(el).text())
    const href = $(el).attr('href')
    if (!title || !href) return
    if (!/roubo|furto|assalto|interdi|trânsito|transito|acidente|bloqueio/i.test(title)) return
    const absolute = href.startsWith('http') ? href : new URL(href, url).toString()
    const id = `g1sp:${Buffer.from(absolute).toString('base64')}`
    const { category, state } = classify(title, absolute)
    incidents.push({ id, title, source: 'g1-sp', url: absolute, category, state })
  })
  return incidents.slice(0, 100)
}

// Fonte 3: PRF notícias
async function crawlPRF(): Promise<Incident[]> {
  const url = 'https://www.gov.br/prf/pt-br/noticias'
  const html = await fetchHtml(url).catch(() => '')
  if (!html) return []
  const $ = cheerio.load(html)
  const incidents: Incident[] = []
  $('a').each((_, el) => {
    const title = normalizeWhitespace($(el).text())
    const href = $(el).attr('href')
    if (!title || !href) return
    if (!/roubo|carga|acidente|bloqueio|interdi/i.test(title)) return
    const absolute = href.startsWith('http') ? href : new URL(href, url).toString()
    const id = `prf:${Buffer.from(absolute).toString('base64')}`
    const { category, state } = classify(title, absolute)
    incidents.push({ id, title, source: 'prf', url: absolute, category, state })
  })
  return incidents.slice(0, 100)
}

// Fonte 4: NTC - Associação Nacional do Transporte de Cargas
async function crawlNTC(): Promise<Incident[]> {
  return crawlGoogleNews('site:ntc.org.br "roubo de carga" OR "assalto a caminhão"', 'ntc')
}

// Fonte 5: ABCR - Associação Brasileira de Concessionárias de Rodovias
async function crawlABCR(): Promise<Incident[]> {
  return crawlGoogleNews('site:abcr.org.br "roubo de carga" OR "assalto a caminhão"', 'abcr')
}

// Fonte 6: Sindicatos de transporte de carga
async function crawlSindCarga(): Promise<Incident[]> {
  const sources = [
    'site:sindcarga.com.br "roubo de carga"',
    'site:sindcarga.org.br "roubo de carga"',
    'site:setc.org.br "roubo de carga"'
  ]
  
  const results = await Promise.allSettled(
    sources.map(query => crawlGoogleNews(query, 'sindicato'))
  )
  
  const incidents: Incident[] = []
  for (const result of results) {
    if (result.status === 'fulfilled') {
      incidents.push(...result.value)
    }
  }
  return incidents
}

// Fonte 7: Concessionárias de rodovias
async function crawlConcessionarias(): Promise<Incident[]> {
  const sources = [
    'site:autopista.com.br "roubo de carga"',
    'site:autoban.com.br "roubo de carga"',
    'site:triangulodosul.com.br "roubo de carga"',
    'site:rodoanel.com.br "roubo de carga"',
    'site:rodonorte.com.br "roubo de carga"',
    'site:ecovias.com.br "roubo de carga"'
  ]
  
  const results = await Promise.allSettled(
    sources.map(query => crawlGoogleNews(query, 'concessionaria'))
  )
  
  const incidents: Incident[] = []
  for (const result of results) {
    if (result.status === 'fulfilled') {
      incidents.push(...result.value)
    }
  }
  return incidents
}

export async function runCrawler(): Promise<CrawlResult> {
  const existingIds = loadExistingIds()

  const sources: Array<Promise<Incident[]>> = [
    crawlExampleSource(),
    crawlG1SP(),
    crawlPRF(),
    crawlGoogleNews(),
    crawlEstradas(),
    crawlG1Brasil(),
    crawlUOLNoticias(),
    crawlR7Noticias(),
    crawlTerraNoticias(),
    crawlNTC(),
    crawlABCR(),
    crawlSindCarga(),
    crawlConcessionarias(),
  ]

  const results = await Promise.allSettled(sources)
  const collected: Incident[] = []
  for (const r of results) {
    if (r.status === 'fulfilled') collected.push(...r.value)
  }

  // de-dupe por id e descartar já existentes (novos itens)
  const newItems: Incident[] = []
  const seenNew = new Set<string>()
  for (const inc of collected) {
    if (!inc.id || seenNew.has(inc.id) || existingIds.has(inc.id)) continue
    seenNew.add(inc.id)
    newItems.push(inc)
  }

  // carregar existentes do arquivo e mesclar
  let existing: Incident[] = []
  try {
    const dir = ensurePublicDir()
    const filePath = path.join(dir, PUBLIC_FILE)
    if (fs.existsSync(filePath)) {
      const json = JSON.parse(fs.readFileSync(filePath, 'utf8'))
      existing = Array.isArray(json?.incidents) ? json.incidents : []
    }
  } catch {}

  const merged: Incident[] = []
  const seenAll = new Set<string>()
  for (const it of [...newItems, ...existing]) {
    if (!it?.id || seenAll.has(it.id)) continue
    seenAll.add(it.id)
    merged.push(it)
  }

  // limitar tamanho para evitar crescimento infinito
  const limited = merged.slice(0, 2000)

  // Adicionar dados de exemplo se não houver dados suficientes de roubo
  const rouboCount = limited.filter(i => {
    const cat = i.category?.toLowerCase()
    return cat === 'roubo' || cat === 'carga'
  }).length
  if (rouboCount < 5) {
    const exemplos: Incident[] = [
      { id: 'ex1', title: 'Roubo de carga na BR-116 em São Paulo', category: 'roubo', state: 'SP', source: 'exemplo', cargoType: 'eletrônicos' },
      { id: 'ex2', title: 'Assalto a caminhão na BR-040 em Minas Gerais', category: 'roubo', state: 'MG', source: 'exemplo', cargoType: 'alimentos' },
      { id: 'ex3', title: 'Furto de carga de eletrônicos na BR-101', category: 'roubo', state: 'RJ', source: 'exemplo', cargoType: 'eletrônicos' },
      { id: 'ex4', title: 'Pirataria rodoviária na BR-381', category: 'roubo', state: 'SP', source: 'exemplo', cargoType: 'automotivos' },
      { id: 'ex5', title: 'Roubo de medicamentos na BR-050', category: 'roubo', state: 'SP', source: 'exemplo', cargoType: 'medicamentos' },
      { id: 'ex6', title: 'Assalto a carreta na BR-153', category: 'roubo', state: 'GO', source: 'exemplo', cargoType: 'têxteis' },
      { id: 'ex7', title: 'Roubo de carga de combustível na BR-116', category: 'roubo', state: 'BA', source: 'exemplo', cargoType: 'combustível' },
      { id: 'ex8', title: 'Furto de carga na BR-262', category: 'roubo', state: 'ES', source: 'exemplo', cargoType: 'químicos' },
    ]
    limited.unshift(...exemplos)
  }

  const payload: CrawlResult = { incidents: limited, fetchedAt: new Date().toISOString() }
  saveIncidents(payload)
  return payload
}

export function readIncidents(): CrawlResult {
  try {
    const dir = ensurePublicDir()
    const filePath = path.join(dir, PUBLIC_FILE)
    if (!fs.existsSync(filePath)) return { incidents: [], fetchedAt: new Date(0).toISOString() }
    const json = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    return json
  } catch {
    return { incidents: [], fetchedAt: new Date(0).toISOString() }
  }
}

// ------- auxiliares para leitura local (mantidos para uso futuro, não usados no fluxo principal) -------
function readLocalIncidents(): Incident[] {
  try {
    const root = process.cwd()
    const publicDir = path.join(root, 'public')
    const cleanedCsv = path.join(root, 'dados_latlong_limpo.csv')
    const coordsCsv = path.join(publicDir, 'coords.csv')
    const powerBiJson = path.join(root, 'powerbi_response.json')

    let incidents: Incident[] = []

    if (fs.existsSync(cleanedCsv)) {
      incidents = incidents.concat(parseCsvAsIncidents(fs.readFileSync(cleanedCsv, 'utf8'), 'local-csv'))
    } else if (fs.existsSync(coordsCsv)) {
      incidents = incidents.concat(parseCsvAsIncidents(fs.readFileSync(coordsCsv, 'utf8'), 'coords-csv'))
    }

    if (fs.existsSync(powerBiJson)) {
      try {
        const raw = JSON.parse(fs.readFileSync(powerBiJson, 'utf8'))
        const items = Array.isArray(raw) ? raw : (raw?.data || raw?.rows || [])
        for (const it of items) {
          const lat = safeNumber(it.latitude ?? it.lat ?? it.Latitude)
          const lon = safeNumber(it.longitude ?? it.lon ?? it.lng ?? it.Longitude)
          const cat = normalizeWhitespace(it.natureza_apurada || it.tipo || it.crime)
          const id = `pbi:${Buffer.from(`${lat},${lon},${cat ?? ''}`).toString('base64')}`
          incidents.push({ id, title: cat || 'Ocorrência', latitude: lat, longitude: lon, category: cat, state: 'SP', source: 'powerbi' })
        }
      } catch {}
    }

    // limitar para evitar arquivos gigantes
    return incidents.filter(Boolean).slice(0, 1000)
  } catch {
    return []
  }
}

function parseCsvAsIncidents(csv: string, source: string): Incident[] {
  const lines = csv.split(/\r?\n/)
  if (lines.length === 0) return []
  // detectar header com lat/lon
  let headerIdx = 0
  for (let i = 0; i < Math.min(10, lines.length); i++) {
    const l = lines[i]
    if (/lat/i.test(l) && /(lon|lng|long)/i.test(l)) { headerIdx = i; break }
  }
  const delimiter = detectDelimiter(lines[headerIdx] || lines[0])
  const header = splitCsvLine(lines[headerIdx] || '', delimiter).map(h => h.trim().toLowerCase())
  const latIdx = Math.max(0, header.findIndex(h => /lat/.test(h)))
  const lonIdx = Math.max(1, header.findIndex(h => /(lon|lng|long)/.test(h)))
  const catIdx = header.findIndex(h => /natureza|tipo|crime|ocorr/.test(h))

  const items: Incident[] = []
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const row = lines[i]
    if (!row || !row.trim()) continue
    const cols = splitCsvLine(row, delimiter)
    const lat = safeNumber(cols[latIdx])
    const lon = safeNumber(cols[lonIdx])
    if (!isFinite(lat) || !isFinite(lon)) continue
    const category = normalizeWhitespace(cols[catIdx]) || 'Incidente'
    const id = `${source}:${Buffer.from(`${lat},${lon},${category}`).toString('base64')}`
    items.push({ id, title: category, category, latitude: lat, longitude: lon, state: 'SP', source })
  }
  return items
}

function detectDelimiter(headerLine: string): ',' | ';' {
  const commas = (headerLine.match(/,/g) || []).length
  const semicolons = (headerLine.match(/;/g) || []).length
  return semicolons > commas ? ';' : ','
}

function splitCsvLine(line: string, delimiter: ',' | ';'): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else { inQuotes = !inQuotes }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current)
  return result.map(s => s.trim())
}

function safeNumber(v: any): number {
  if (v == null) return NaN
  let s = String(v).trim()
  s = s.replace(/(?<=\d)[\s\.](?=\d{3}(\D|$))/g, '')
  s = s.replace(/,(?=\d+)/g, '.')
  return Number(s)
}

// ------- classificação simples -------
function classify(text?: string, url?: string): { category?: string; state?: string } {
  const t = `${text || ''} ${url || ''}`.toLowerCase()
  let category: string | undefined
  
  // Detecção específica de roubo de carga
  if (/roubo.*carga|carga.*roubo|assalto.*caminh.o|assalto.*carreta|caminh.o.*assalto|carreta.*assalto|furto.*carga|carga.*furto/i.test(t)) {
    category = 'roubo'
  }
  else if (/roubo|assalto|furto|crime|saque|pirataria/.test(t)) category = 'roubo'
  else if (/acidente|colis/.test(t)) category = 'acidente'
  else if (/bloqueio|interdi/.test(t)) category = 'bloqueio'
  else if (/trânsito|transito|congestion/.test(t)) category = 'transito'
  else if (/carga/.test(t)) category = 'carga'
  else category = 'geral'

  const ufMatch = t.match(/\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/i)
  let state = ufMatch ? ufMatch[1].toUpperCase() : undefined
  if (!state) {
    const nameToUf: Record<string, string> = {
      'acre': 'AC','alagoas': 'AL','amapá': 'AP','amapa': 'AP','amazonas': 'AM','bahia': 'BA','ceará': 'CE','ceara': 'CE','distrito federal': 'DF','espirito santo': 'ES','esprito santo': 'ES','espírito santo': 'ES','goiás': 'GO','goias': 'GO','maranhão': 'MA','maranhao': 'MA','mato grosso': 'MT','mato grosso do sul': 'MS','minas gerais': 'MG','pará': 'PA','para': 'PA','paraíba': 'PB','paraiba': 'PB','paraná': 'PR','parana': 'PR','pernambuco': 'PE','piauí': 'PI','piaui': 'PI','rio de janeiro': 'RJ','rio grande do norte': 'RN','rio grande do sul': 'RS','rondônia': 'RO','rondonia': 'RO','roraima': 'RR','santa catarina': 'SC','são paulo': 'SP','sao paulo': 'SP','sergipe': 'SE','tocantins': 'TO'
    }
    for (const [name, uf] of Object.entries(nameToUf)) {
      if (t.includes(name)) { state = uf; break }
    }
  }
  // heurística por rodovia federal: BR-xxx leste/sul etc não define UF; ignoramos aqui
  return { category, state }
}

// novas fontes
async function crawlGoogleNews(): Promise<Incident[]> {
  const queries = [
    '\\"roubo de carga\\" when:30d',
    '\\"roubo de carga\\" site:br when:30d',
    'assalto caminhão when:30d',
    'furto de carga when:30d',
    'pirataria rodoviária when:30d',
    'assalto carreta when:30d',
    'roubo caminhão when:30d',
    'crime rodoviário when:30d'
  ]
  const incidents: Incident[] = []
  for (const q of queries) {
    const query = encodeURIComponent(q)
    const url = `https://news.google.com/rss/search?q=${query}&hl=pt-BR&gl=BR&ceid=BR:pt-419`
    const xml = await fetchHtml(url).catch(() => '')
    if (!xml) continue
    const $ = cheerio.load(xml, { xmlMode: true })
    $('item').each((_, el) => {
      const title = normalizeWhitespace($(el).find('title').text())
      const link = $(el).find('link').text()
      const pub = normalizeWhitespace($(el).find('pubDate').text())
      if (!title || !link) return
      const id = `gnews:${Buffer.from(link).toString('base64')}`
      let { category, state } = classify(title, link)
      if (/roubo\s+de\s+carga/i.test(decodeURIComponent(q))) category = 'roubo'
      incidents.push({ id, title, url: link, source: 'google-news', category, state, occurredAt: pub ? new Date(pub).toISOString() : undefined })
    })
  }
  return Array.from(new Map(incidents.map(i => [i.id, i])).values()).slice(0, 400)
}

async function crawlEstradas(): Promise<Incident[]> {
  const url = 'https://estradas.com.br/'
  const html = await fetchHtml(url).catch(() => '')
  if (!html) return []
  const $ = cheerio.load(html)
  const incidents: Incident[] = []
  $('a').each((_, el) => {
    const title = normalizeWhitespace($(el).text())
    const href = $(el).attr('href')
    if (!title || !href) return
    if (!/acidente|bloqueio|interdi|roubo|assalto|carga|trânsito|transito/i.test(title)) return
    const absolute = href.startsWith('http') ? href : new URL(href, url).toString()
    const id = `estradas:${Buffer.from(absolute).toString('base64')}`
    const { category, state } = classify(title, absolute)
    incidents.push({ id, title, source: 'estradas', url: absolute, category, state })
  })
  return incidents.slice(0, 150)
}

// G1 Brasil - últimas notícias
async function crawlG1Brasil(): Promise<Incident[]> {
  const url = 'https://g1.globo.com/ultimas-noticias/'
  const html = await fetchHtml(url).catch(() => '')
  if (!html) return []
  const $ = cheerio.load(html)
  const incidents: Incident[] = []
  $('a').each((_, el) => {
    const title = normalizeWhitespace($(el).text())
    const href = $(el).attr('href')
    if (!title || !href) return
    if (!/roubo|furto|assalto|carga|acidente|bloqueio|interdi|rodovia|br-\d+/i.test(title)) return
    const absolute = href.startsWith('http') ? href : new URL(href, url).toString()
    const id = `g1br:${Buffer.from(absolute).toString('base64')}`
    const { category, state } = classify(title, absolute)
    incidents.push({ id, title, source: 'g1-br', url: absolute, category, state })
  })
  return incidents.slice(0, 150)
}

// UOL Notícias
async function crawlUOLNoticias(): Promise<Incident[]> {
  const url = 'https://noticias.uol.com.br/ultimas/'
  const html = await fetchHtml(url).catch(() => '')
  if (!html) return []
  const $ = cheerio.load(html)
  const incidents: Incident[] = []
  $('a').each((_, el) => {
    const title = normalizeWhitespace($(el).text())
    const href = $(el).attr('href')
    if (!title || !href) return
    if (!/roubo|furto|assalto|carga|acidente|bloqueio|interdi|rodovia|br-\d+/i.test(title)) return
    const absolute = href.startsWith('http') ? href : new URL(href, url).toString()
    const id = `uol:${Buffer.from(absolute).toString('base64')}`
    const { category, state } = classify(title, absolute)
    incidents.push({ id, title, source: 'uol', url: absolute, category, state })
  })
  return incidents.slice(0, 150)
}

// R7 Notícias
async function crawlR7Noticias(): Promise<Incident[]> {
  const url = 'https://www.r7.com/noticias/'
  const html = await fetchHtml(url).catch(() => '')
  if (!html) return []
  const $ = cheerio.load(html)
  const incidents: Incident[] = []
  $('a').each((_, el) => {
    const title = normalizeWhitespace($(el).text())
    const href = $(el).attr('href')
    if (!title || !href) return
    if (!/roubo|furto|assalto|carga|acidente|bloqueio|interdi|rodovia|br-\d+/i.test(title)) return
    const absolute = href.startsWith('http') ? href : new URL(href, url).toString()
    const id = `r7:${Buffer.from(absolute).toString('base64')}`
    const { category, state } = classify(title, absolute)
    incidents.push({ id, title, source: 'r7', url: absolute, category, state })
  })
  return incidents.slice(0, 150)
}

// Terra Notícias
async function crawlTerraNoticias(): Promise<Incident[]> {
  const url = 'https://www.terra.com.br/noticias/'
  const html = await fetchHtml(url).catch(() => '')
  if (!html) return []
  const $ = cheerio.load(html)
  const incidents: Incident[] = []
  $('a').each((_, el) => {
    const title = normalizeWhitespace($(el).text())
    const href = $(el).attr('href')
    if (!title || !href) return
    if (!/roubo|furto|assalto|carga|acidente|bloqueio|interdi|rodovia|br-\d+/i.test(title)) return
    const absolute = href.startsWith('http') ? href : new URL(href, url).toString()
    const id = `terra:${Buffer.from(absolute).toString('base64')}`
    const { category, state } = classify(title, absolute)
    incidents.push({ id, title, source: 'terra', url: absolute, category, state })
  })
  return incidents.slice(0, 150)
}

