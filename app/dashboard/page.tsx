"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line } from "recharts"
import { useEffect, useMemo, useState } from "react"

type ApiIncidents = {
  total: number
  byState?: Record<string, number>
  byCargo?: Record<string, number>
  timeseries?: Array<{ date: string; count: number }>
  fetchedAt: string
}

export default function Dashboard() {
  const [data, setData] = useState<ApiIncidents | null>(null)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/incidents?onlyThefts=1', { cache: 'no-store' })
      const json: ApiIncidents = await res.json()
      setData(json)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const byStateData = useMemo(() => {
    const src = data?.byState || {}
    return Object.entries(src).map(([state, thefts]) => ({ state, thefts }))
  }, [data])

  const cargoData = useMemo(() => {
    const entries = Object.entries(data?.byCargo || {})
    const sorted = entries.sort((a, b) => b[1] - a[1])
    const head = sorted.slice(0, 6)
    const tailSum = sorted.slice(6).reduce((s, [, v]) => s + v, 0)
    const base = tailSum > 0 ? [...head, ['outras', tailSum] as [string, number]] : head
    const palette: Record<string, string> = {
      'eletrônicos': '#ef4444',
      'alimentos': '#f97316',
      'químicos': '#eab308',
      'automotivos': '#22c55e',
      'têxteis': '#3b82f6',
      'bebidas': '#a855f7',
      'combustíveis': '#14b8a6',
      'medicamentos': '#f43f5e',
      'eletrodomésticos': '#8b5cf6',
      'cigarros': '#06b6d4',
      'metais': '#64748b',
      'tecnologia': '#0ea5e9',
      'outras': '#94a3b8',
    }
    return base.map(([name, value]) => ({ name, value, color: palette[name] || '#8884d8' }))
  }, [data])

  const topState = useMemo(() => {
    const arr = Object.entries(data?.byState || {})
    if (arr.length === 0) return '—'
    return arr.sort((a, b) => b[1] - a[1])[0][0]
  }, [data])

  const topCargo = useMemo(() => {
    const arr = Object.entries(data?.byCargo || {})
    if (arr.length === 0) return '—'
    return arr.sort((a, b) => b[1] - a[1])[0][0]
  }, [data])

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Roubos de carga (fontes web)</p>
        </div>
        <button
          onClick={async () => { setRefreshing(true); try { await fetch('/api/crawl', { method: 'POST' }); await load(); } finally { setRefreshing(false) } }}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md disabled:opacity-50"
          disabled={refreshing}
        >
          {refreshing ? 'Atualizando...' : 'Atualizar dados'}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total de Roubos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loading ? '—' : (data?.total ?? 0)}</div>
            <p className="text-xs text-muted-foreground">{data?.fetchedAt ? new Date(data.fetchedAt).toLocaleString('pt-BR') : 'Sem dados'}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Estado com mais ocorrências</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{topState}</div>
            <p className="text-xs text-muted-foreground">Maior concentração recente</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Carga mais roubada</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize">{topCargo}</div>
            <p className="text-xs text-muted-foreground">Estimado por palavras‑chave</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Coletas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{refreshing ? 'Atualizando' : 'OK'}</div>
            <p className="text-xs text-muted-foreground">Crawler + agregações</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Roubos por Estado</CardTitle>
            <CardDescription>Distribuição por UF</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={byStateData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="state" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="thefts" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Carga mais roubada</CardTitle>
            <CardDescription>Percentual por tipo de carga</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={320}>
              <PieChart>
                <Pie data={cargoData} cx="50%" cy="50%" labelLine={false} outerRadius={80} dataKey="value">
                  {cargoData.map((c, i) => (<Cell key={i} fill={c.color} />))}
                </Pie>
                <Tooltip />
                <Legend layout="vertical" verticalAlign="middle" align="right" />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ocorrências por dia</CardTitle>
          <CardDescription>Últimos 14 dias</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={(data?.timeseries || []).map(p => ({ day: p.date.slice(5), count: p.count }))}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  )
}
