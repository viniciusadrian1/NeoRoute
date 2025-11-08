import fs from 'fs'
import path from 'path'
import { spawn } from 'child_process'

const FIVE_MINUTES_MS = 5 * 60 * 1000

function fileExists(p: string): boolean {
  try { return fs.existsSync(p) } catch { return false }
}

function getMtimeMs(p: string): number | null {
  try { return fs.statSync(p).mtimeMs } catch { return null }
}

export function ensurePublicDir(): string {
  const dir = path.join(process.cwd(), 'public')
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  return dir
}

export async function runNotebookOnce(timeoutMs: number = 5 * 60 * 1000): Promise<{ ok: boolean; error?: string }>{
  return new Promise((resolve) => {
    // Executa notebook com nbconvert. Requer Python + Jupyter instalados.
    const args = ['-m', 'jupyter', 'nbconvert', '--to', 'notebook', '--inplace', '--execute', 'dadosspcarga.ipynb', '--ExecutePreprocessor.timeout=300']
    const child = spawn('python', args, { cwd: process.cwd(), shell: false })

    let stderrBuf = ''
    child.stderr.on('data', (d) => { stderrBuf += d?.toString?.() || '' })

    const timer = setTimeout(() => {
      try { child.kill('SIGKILL') } catch {}
      resolve({ ok: false, error: 'timeout' })
    }, timeoutMs)

    child.on('exit', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve({ ok: true })
      else resolve({ ok: false, error: `exit ${code}: ${stderrBuf}` })
    })
  })
}

export async function runScraperIfNeeded(): Promise<void> {
  const publicDir = ensurePublicDir()
  const csvPath = path.join(publicDir, 'coords.csv')
  const nbOutPath = path.join(process.cwd(), 'spcarga_coords.csv')
  const needsRun = !fileExists(csvPath) || ((Date.now() - (getMtimeMs(csvPath) || 0)) > FIVE_MINUTES_MS)
  if (!needsRun) {
    // mesmo sem rodar, se saída do notebook estiver mais recente, sincroniza
    const nbM = getMtimeMs(nbOutPath)
    const pubM = getMtimeMs(csvPath)
    if (nbM && (!pubM || nbM > pubM)) {
      try { fs.copyFileSync(nbOutPath, csvPath) } catch {}
    }
    return
  }
  try {
    const res = await runNotebookOnce()
    if (res.ok) {
      // copia saída padrão do notebook para public/coords.csv, se existir
      if (fileExists(nbOutPath)) {
        try { fs.copyFileSync(nbOutPath, csvPath) } catch {}
      }
    }
  } catch {
    // Falha silenciosa; endpoint usará fallback
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __scraperInterval: NodeJS.Timeout | undefined
}

export function startScraperCron(): void {
  if (global.__scraperInterval) return
  global.__scraperInterval = setInterval(() => {
    runScraperIfNeeded().catch(() => {})
  }, FIVE_MINUTES_MS)
}


