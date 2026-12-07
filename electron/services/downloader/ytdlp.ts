import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmod, mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const RELEASE = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download'

export function assetName(platform = process.platform, arch = process.arch): string {
  if (platform === 'darwin') return 'yt-dlp_macos'
  if (platform === 'win32') return 'yt-dlp.exe'
  return arch === 'arm64' ? 'yt-dlp_linux_aarch64' : 'yt-dlp_linux'
}

export const binaryPath = (binDir: string) => join(binDir, assetName())

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(120_000) })
  if (!res.ok) throw new Error(`Descarga fallida (${res.status}) desde ${new URL(url).host}`)
  return Buffer.from(await res.arrayBuffer())
}

/** Descarga yt-dlp de GitHub Releases y verifica su SHA-256 antes de instalarlo. */
export async function installYtdlp(binDir: string): Promise<void> {
  const name = assetName()
  const [bin, sums] = await Promise.all([download(`${RELEASE}/${name}`), download(`${RELEASE}/SHA2-256SUMS`)])
  const line = sums.toString('utf8').split('\n').find((l) => l.trim().endsWith(` ${name}`))
  const expected = line?.trim().split(/\s+/)[0]
  if (!expected) throw new Error('No se encontró el checksum de yt-dlp; instalación cancelada')
  const actual = createHash('sha256').update(bin).digest('hex')
  if (actual !== expected) throw new Error('El checksum de yt-dlp no coincide; instalación cancelada')
  await mkdir(binDir, { recursive: true })
  const dest = binaryPath(binDir)
  const tmp = `${dest}.tmp`
  await writeFile(tmp, bin)
  await chmod(tmp, 0o755)
  await rename(tmp, dest)
}

export function getVersion(binPath: string): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const p = spawn(binPath, ['--version'])
      let out = ''
      p.stdout.on('data', (d) => (out += d))
      p.on('error', () => resolve(null))
      p.on('close', (code) => resolve(code === 0 ? out.trim() : null))
    } catch {
      resolve(null)
    }
  })
}

export interface BuildArgsInput {
  url: string
  format: 'mp3' | 'flac' | 'mp4'
  quality: string
  outDir: string
  ffmpegPath: string
}

export function validateUrl(raw: string): string {
  let u: URL
  try {
    u = new URL(raw.trim())
  } catch {
    throw new Error('El enlace no es válido')
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('Solo se admiten enlaces http(s)')
  return u.toString()
}

export function buildArgs(i: BuildArgsInput): string[] {
  const args = [
    '--no-playlist',
    '--no-simulate',
    '--progress',
    '--newline',
    '--ffmpeg-location', i.ffmpegPath,
    '--embed-metadata',
    '--embed-thumbnail',
    '--convert-thumbnails', 'jpg',
    '--progress-template',
    'dl:%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s',
    '--print', 'before_dl:TITLE:%(title)s',
    '--print', 'after_move:FILE:%(filepath)s',
    '-o', join(i.outDir, '%(title).150B [%(id)s].%(ext)s')
  ]
  if (i.format === 'mp3') args.push('-x', '--audio-format', 'mp3', '--audio-quality', '320K')
  else if (i.format === 'flac') args.push('-x', '--audio-format', 'flac')
  else {
    const h = Number(i.quality) || 1080
    args.push(
      '-f', `bv*[height<=${h}][ext=mp4]+ba[ext=m4a]/bv*[height<=${h}]+ba/b[height<=${h}]/b`,
      '--merge-output-format', 'mp4'
    )
  }
  // "--" evita que una URL que empiece por "-" se interprete como opción.
  args.push('--', i.url)
  return args
}

export interface Progress {
  percent: number
  speed: string
  eta: string
}

const num = (s: string) => (/^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN)

export function parseProgress(line: string): Progress | null {
  if (!line.startsWith('dl:')) return null
  const [done, total, est, speed, eta] = line.slice(3).split('|')
  const t = num(total) || num(est)
  const percent = t > 0 ? Math.min(100, (num(done) / t) * 100) : 0
  const sp = num(speed)
  const e = num(eta)
  return {
    percent,
    speed: sp > 0 ? `${(sp / 1024 / 1024).toFixed(1)} MB/s` : '',
    eta: e >= 0 ? `${Math.floor(e / 60)}:${String(Math.floor(e % 60)).padStart(2, '0')}` : ''
  }
}

export interface RunHandlers {
  onTitle: (t: string) => void
  onProgress: (p: Progress) => void
}

export interface RunResult {
  child: ChildProcess
  done: Promise<{ file: string | null; code: number | null; stderr: string }>
}

export function runYtdlp(binPath: string, args: string[], h: RunHandlers): RunResult {
  const child = spawn(binPath, args, { stdio: ['ignore', 'pipe', 'pipe'] })
  let file: string | null = null
  let stderr = ''
  let buf = ''
  child.stdout.on('data', (d: Buffer) => {
    buf += d.toString('utf8')
    const lines = buf.split(/\r?\n/)
    buf = lines.pop() ?? ''
    for (const line of lines) {
      const p = parseProgress(line)
      if (p) h.onProgress(p)
      else if (line.startsWith('TITLE:')) h.onTitle(line.slice(6))
      else if (line.startsWith('FILE:')) file = line.slice(5)
    }
  })
  child.stderr.on('data', (d: Buffer) => {
    stderr = (stderr + d.toString('utf8')).slice(-4000)
  })
  const done = new Promise<{ file: string | null; code: number | null; stderr: string }>((resolve) => {
    child.on('error', (e) => resolve({ file: null, code: -1, stderr: String(e.message) }))
    child.on('close', (code) => resolve({ file, code, stderr }))
  })
  return { child, done }
}

// ---------- Búsqueda en línea ----------
export interface SearchResult {
  id: string
  title: string
  channel: string
  durationSec: number
  thumbnail: string | null
  url: string
}

export function buildSearchArgs(query: string, limit: number): string[] {
  const q = query.replace(/[\r\n]+/g, ' ').trim().slice(0, 200)
  if (!q) throw new Error('Escribe qué quieres buscar')
  // El prefijo "ytsearchN:" y "--" impiden que la consulta se interprete como opción.
  return ['--flat-playlist', '--dump-json', '--no-warnings', '--', `ytsearch${limit}:${q}`]
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')

export function parseSearchOutput(out: string): SearchResult[] {
  const results: SearchResult[] = []
  for (const line of out.split('\n')) {
    if (!line.trim().startsWith('{')) continue
    let j: Record<string, unknown>
    try {
      j = JSON.parse(line)
    } catch {
      continue
    }
    const id = str(j.id)
    const rawUrl = str(j.webpage_url) || str(j.url) || (id ? `https://www.youtube.com/watch?v=${id}` : '')
    let url: string
    try {
      url = validateUrl(rawUrl)
    } catch {
      continue
    }
    const thumbs = Array.isArray(j.thumbnails) ? (j.thumbnails as Record<string, unknown>[]) : []
    const thumb = str(j.thumbnail) || str(thumbs.at(-1)?.url)
    results.push({
      id: id || url,
      title: str(j.title) || url,
      channel: str(j.channel) || str(j.uploader),
      durationSec: typeof j.duration === 'number' ? j.duration : 0,
      thumbnail: thumb.startsWith('https://') ? thumb : null,
      url
    })
  }
  return results
}

export function runSearch(binPath: string, query: string, limit = 10, timeoutMs = 30_000): Promise<SearchResult[]> {
  const args = buildSearchArgs(query, limit)
  return new Promise((resolve, reject) => {
    const child = spawn(binPath, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      reject(new Error('La búsqueda tardó demasiado'))
    }, timeoutMs)
    child.stdout.on('data', (d: Buffer) => (out += d.toString('utf8')))
    child.stderr.on('data', (d: Buffer) => (err = (err + d.toString('utf8')).slice(-2000)))
    child.on('error', (e) => {
      clearTimeout(timer)
      reject(new Error(`No se pudo ejecutar yt-dlp: ${e.message}`))
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code !== 0 && !out.trim()) reject(new Error(err.trim().split('\n').slice(-1)[0] || `yt-dlp terminó con código ${code}`))
      else resolve(parseSearchOutput(out))
    })
  })
}
