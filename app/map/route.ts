import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export async function GET() {
  try {
    const filePath = path.join(process.cwd(), 'index.html')
    const html = fs.readFileSync(filePath, 'utf8')
    return new NextResponse(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  } catch (err) {
    return NextResponse.json({ error: 'index.html não encontrado' }, { status: 404 })
  }
}


