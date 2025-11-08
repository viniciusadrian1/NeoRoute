import { NextResponse } from 'next/server'
import { runCrawler } from '@/lib/crawler'

export async function POST() {
  try {
    const result = await runCrawler()
    return NextResponse.json({ ok: true, ...result })
  } catch (error) {
    return NextResponse.json({ ok: false, error: 'Falha ao executar crawler' }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({ message: 'Use POST para disparar o crawler' })
}


