import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { runScraperIfNeeded, startScraperCron } from '@/lib/scraper'

type CoordRow = {
  latitude: number
  longitude: number
  natureza_apurada?: string
}

function parseCsvToRows(csvText: string): CoordRow[] {
  const lines = csvText.split(/\r?\n/)
  if (lines.length === 0) return []

  // locate header line: first line that contains two numeric-looking columns titles or known names
  let headerLineIdx = 0
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const l = lines[i]
    if (!l) continue
    const hasLat = /lat/i.test(l)
    const hasLon = /(lon|lng|long)/i.test(l)
    if (hasLat && hasLon) { headerLineIdx = i; break }
  }

  const delimiter = detectDelimiter(lines[headerLineIdx] || lines[0])
  const header = splitCsvLine(lines[headerLineIdx] || '', delimiter).map(h => h.trim().toLowerCase())
  const latIdx = Math.max(0, header.findIndex(h => /lat/.test(h)))
  const lonIdx = Math.max(1, header.findIndex(h => /(lon|lng|long)/.test(h)))
  const natIdx = header.findIndex(h => /natureza|tipo|crime|ocorr/.test(h))

  const rows: CoordRow[] = []
  for (let i = headerLineIdx + 1; i < lines.length; i++) {
    const raw = lines[i]
    if (!raw || !raw.trim()) continue
    const cols = splitCsvLine(raw, delimiter)
    const lat = parseLocaleNumber(cols[latIdx])
    const lon = parseLocaleNumber(cols[lonIdx])
    if (!isFinite(lat) || !isFinite(lon)) continue
    // filter insane values
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) continue
    rows.push({ latitude: lat, longitude: lon, natureza_apurada: natIdx >= 0 ? cols[natIdx] : undefined })
  }
  return rows
}

function detectDelimiter(headerLine: string): ',' | ';' {
  const commas = (headerLine.match(/,/g) || []).length
  const semicolons = (headerLine.match(/;/g) || []).length
  if (semicolons > commas) return ';'
  return ','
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

function parseLocaleNumber(v?: string): number {
  if (v == null) return NaN
  let s = String(v).trim()
  // troca vírgula decimal por ponto quando apropriado e remove milhar
  if (/;|,/.test(s)) {
    // se tiver ponto e vírgula, já tratamos pelo delimitador; apenas normaliza vírgula decimal
  }
  // remove separadores de milhar: . ou espaço entre dígitos
  s = s.replace(/(?<=\d)[\s\.](?=\d{3}(\D|$))/g, '')
  // vírgula decimal -> ponto
  s = s.replace(/,(?=\d+)/g, '.')
  const n = Number(s)
  return n
}

// Dedupe por grid ~50m e filtro para lat/lon do estado de SP
function sanitizeAndDedupe(rows: CoordRow[]): CoordRow[] {
  const MIN_LAT = -25.5, MAX_LAT = -19.5
  const MIN_LON = -53.5, MAX_LON = -44.0
  const grid = new Map<string, CoordRow>()
  const cellSize = 0.0005 // ~55m
  for (const r of rows) {
    if (r.latitude < MIN_LAT || r.latitude > MAX_LAT) continue
    if (r.longitude < MIN_LON || r.longitude > MAX_LON) continue
    const gx = Math.round(r.latitude / cellSize)
    const gy = Math.round(r.longitude / cellSize)
    const key = `${gx}:${gy}`
    if (!grid.has(key)) grid.set(key, r)
  }
  return Array.from(grid.values())
}

export async function GET() {
  try {
    // inicia cron em background
    startScraperCron()

    const publicDir = path.join(process.cwd(), 'public')
    const csvPath = path.join(publicDir, 'coords.csv')
    // novo arquivo preferencial fornecido pelo usuário na raiz do projeto
    const cleanedCsvPath = path.join(process.cwd(), 'dados_latlong_limpo.csv')
    const jsonPath = path.join(publicDir, 'coords.json')
    const powerBiJson = path.join(process.cwd(), 'powerbi_response.json')

    // se ausente ou antigo, tenta rodar o notebook de forma assíncrona
    await runScraperIfNeeded()

    // Se existir dados_latlong_limpo.csv, usa EXCLUSIVAMENTE esse arquivo
    if (fs.existsSync(cleanedCsvPath)) {
      const text = fs.readFileSync(cleanedCsvPath, 'utf8')
      const rows = sanitizeAndDedupe(parseCsvToRows(text))
      return NextResponse.json(rows, { status: 200 })
    }

    // Caso contrário, carrega de múltiplas fontes e mescla
    let merged: CoordRow[] = []
    if (fs.existsSync(csvPath)) {
      const text = fs.readFileSync(csvPath, 'utf8')
      merged = merged.concat(parseCsvToRows(text))
    }
    if (fs.existsSync(jsonPath)) {
      try { merged = merged.concat(JSON.parse(fs.readFileSync(jsonPath, 'utf8'))) } catch {}
    }
    if (fs.existsSync(powerBiJson)) {
      try {
        const raw = JSON.parse(fs.readFileSync(powerBiJson, 'utf8'))
        // tenta mapear formatos comuns do PowerBI exportado
        const items = Array.isArray(raw) ? raw : (raw?.data || raw?.rows || [])
        for (const it of items) {
          const lat = parseLocaleNumber(it.latitude ?? it.lat ?? it.Latitude)
          const lon = parseLocaleNumber(it.longitude ?? it.lon ?? it.lng ?? it.Longitude)
          if (isFinite(lat) && isFinite(lon)) {
            merged.push({ latitude: lat, longitude: lon, natureza_apurada: it.natureza_apurada || it.tipo || it.crime })
          }
        }
      } catch {}
    }

    if (merged.length > 0) {
      return NextResponse.json(sanitizeAndDedupe(merged), { status: 200 })
    }

    if (fs.existsSync(jsonPath)) {
      const text = fs.readFileSync(jsonPath, 'utf8')
      const rows = sanitizeAndDedupe(JSON.parse(text))
      return NextResponse.json(rows, { status: 200 })
    }

    // fallback final: retorna alguns pontos fixos para facilitar diagnóstico
    const fallback = [
      { latitude: -23.5489, longitude: -46.6388, natureza_apurada: 'Roubo de carga' },
      { latitude: -23.5505, longitude: -46.6333, natureza_apurada: 'Furto de veículo' },
      { latitude: -23.5614, longitude: -46.6563, natureza_apurada: 'Roubo (art. 157)' },
    ]
    return NextResponse.json(fallback, { status: 200 })
  } catch (err) {
    return NextResponse.json({ error: 'Falha ao carregar coordenadas' }, { status: 500 })
  }
}


