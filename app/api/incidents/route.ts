import { NextRequest, NextResponse } from 'next/server'
import { readIncidents } from '@/lib/crawler'

type TimeseriesPoint = { date: string; count: number }

export async function GET(req: NextRequest) {
  const data = readIncidents()
  const onlyThefts = req.nextUrl.searchParams.get('onlyThefts') === '1' || req.nextUrl.searchParams.get('onlyThefts') === 'true'

  let sourceItems = data.incidents
  if (onlyThefts) {
    sourceItems = data.incidents.filter(i => {
      const cat = normalizeCategory(i.category)
      // Incluir roubo, carga e verificar texto para crimes relacionados
      if (cat === 'roubo' || cat === 'carga') return true
      const text = `${i.title || ''} ${i.description || ''} ${i.url || ''}`.toLowerCase()
      return isCargoTheft(text)
    })
  }
  const total = sourceItems.length

  const byCategory: Record<string, number> = {}
  const byState: Record<string, number> = {}
  const byCargo: Record<string, number> = {}
  const timeseriesMap: Map<string, number> = new Map()

  for (const inc of sourceItems) {
    const cat = normalizeCategory(inc.category)
    byCategory[cat] = (byCategory[cat] || 0) + 1

    const uf = (inc.state || 'N/A').toUpperCase()
    byState[uf] = (byState[uf] || 0) + 1

    const d = inc.occurredAt ? new Date(inc.occurredAt) : undefined
    if (d && !isNaN(d.getTime())) {
      const key = d.toISOString().slice(0, 10)
      timeseriesMap.set(key, (timeseriesMap.get(key) || 0) + 1)
    }

    const text = `${inc.title || ''} ${inc.description || ''}`.toLowerCase()
    const cargo = extractCargo(text)
    byCargo[cargo] = (byCargo[cargo] || 0) + 1
  }

  const today = new Date()
  const series: TimeseriesPoint[] = []
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    series.push({ date: key, count: timeseriesMap.get(key) || 0 })
  }

  return NextResponse.json({
    total,
    byCategory,
    byState,
    byCargo,
    timeseries: series,
    items: sourceItems,
    fetchedAt: data.fetchedAt,
  })
}

function normalizeCategory(input?: string): string {
  const t = (input || '').trim().toLowerCase()
  if (/roubo|assalto|furto/.test(t)) return 'roubo'
  if (/acidente|colis|capot|engavet/.test(t)) return 'acidente'
  if (/bloqueio|interdi|interdição/.test(t)) return 'bloqueio'
  if (/trânsito|transito|congestion/.test(t)) return 'trânsito'
  if (/carga/.test(t)) return 'carga'
  return 'outras'
}

function extractCargo(text: string): string {
  const dict: Array<[string, RegExp]> = [
    ['eletrônicos', /(eletr[oô]nicos?|celular|tv|televis[ãa]o|notebook|inform[aá]tica|smartphone)/],
    ['alimentos', /(alimento|comida|carnes?|frango|gr[aã]os|cereais|arroz|feij[aã]o|hortif[ríi]ti|latic[ií]nios|leite)/],
    ['bebidas', /(bebida|cerveja|refrigerante|[v]inho|[w]hisky|[cç]acha[cç]a)/],
    ['combustíveis', /(combust[ií]vel|gasolina|diesel|etanol|[oó]leo)/],
    ['medicamentos', /(medicamento|rem[eé]dio|f[aá]rmacos?|hospitalar)/],
    ['têxteis', /(t[eê]xtil|roupa|vestu[aá]rio|malha|tecido)/],
    ['automotivos', /(autope[cç]a|pneus?|ve[ií]culo|carro|caminh[aã]o|moto|pe[cç]as)/],
    ['químicos', /(qu[ií]mico|qu[ií]mica|fertilizante|defensivo)/],
    ['eletrodomésticos', /(eletrodom[eé]stico|geladeira|fog[aã]o|micro-ondas|lavadora)/],
    ['cigarros', /(cigarro|fumo|tabaco)/],
    ['metais', /(a[cç]o|ferro|cobre|alum[ií]nio)/],
    ['tecnologia', /(hardware|servidor|componentes?)/],
  ]
  for (const [name, rx] of dict) { if (rx.test(text)) return name }
  return 'outras'
}

function isCargoTheft(text: string): boolean {
  const t = text.toLowerCase()
  const theft = /(roubo|assalto|furto|saque|pirat[aá]ria)/.test(t)
  const cargo = /(carga|caminh[aã]o|carreta|carret[aã]|container|carregamento|mercadoria|ba[uú]|semirreboque)/.test(t)
  return theft && cargo
}


