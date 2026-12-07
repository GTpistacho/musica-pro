import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import type { LyricsResult } from '../../../shared/ipc'
import { getDb } from '../database'

type Row = Record<string, string | number | bigint | null | Uint8Array>

interface LrclibItem {
  syncedLyrics?: string | null
  plainLyrics?: string | null
  instrumental?: boolean
  duration?: number
}

const BASE = 'https://lrclib.net/api'
const HEADERS = { 'User-Agent': 'MusicaPro/0.1.0' }

function getTrack(id: string): Row {
  const t = getDb().prepare('SELECT * FROM tracks WHERE id = ?').get(Number(id)) as Row | undefined
  if (!t) throw new Error('Pista no encontrada')
  return t
}

async function fetchJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(8000) })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`LRCLIB respondió ${res.status}`)
  return (await res.json()) as T
}

function pick(item: LrclibItem | null | undefined): string | null {
  if (!item || item.instrumental) return null
  return item.syncedLyrics?.trim() || item.plainLyrics?.trim() || null
}

async function searchLrclib(t: Row): Promise<string | null> {
  const title = String(t.title)
  const artist = String(t.artist) === 'Desconocido' ? '' : String(t.artist)
  const duration = Math.round(Number(t.duration))

  if (artist) {
    const q = new URLSearchParams({ track_name: title, artist_name: artist })
    if (t.album) q.set('album_name', String(t.album))
    if (duration > 0) q.set('duration', String(duration))
    const exact = pick(await fetchJson<LrclibItem>(`${BASE}/get?${q}`))
    if (exact) return exact
  }
  const q = new URLSearchParams({ q: artist ? `${artist} ${title}` : title })
  const list = (await fetchJson<LrclibItem[]>(`${BASE}/search?${q}`)) ?? []
  // Prefiere resultados con letra sincronizada y duración cercana (±5 s).
  const close = duration > 0 ? list.filter((i) => Math.abs((i.duration ?? 0) - duration) <= 5) : list
  const pool = close.length ? close : list
  return pick(pool.find((i) => i.syncedLyrics) ?? pool.find((i) => i.plainLyrics))
}

function save(trackId: string, content: string, source: string): void {
  getDb()
    .prepare(
      'INSERT INTO lyrics (track_id, content, source) VALUES (?,?,?) ON CONFLICT(track_id) DO UPDATE SET content = excluded.content, source = excluded.source'
    )
    .run(Number(trackId), content, source)
}

/** Orden: .lrc junto al archivo → caché/manual → LRCLIB (solo si `online`). */
export async function getLyrics(trackId: string, opts: { refresh?: boolean } = {}): Promise<LyricsResult> {
  const t = getTrack(trackId)
  const path = String(t.path)

  if (!opts.refresh) {
    const sidecar = path.slice(0, path.length - extname(path).length) + '.lrc'
    try {
      return { content: await readFile(sidecar, 'utf8'), source: 'file' }
    } catch {
      /* no hay .lrc junto al archivo */
    }
    const cached = getDb().prepare('SELECT content, source FROM lyrics WHERE track_id = ?').get(Number(trackId)) as Row | undefined
    if (cached) return { content: String(cached.content), source: cached.source as LyricsResult['source'] }
  }

  const found = await searchLrclib(t)
  if (!found) return { content: null, source: null }
  save(trackId, found, 'lrclib')
  return { content: found, source: 'lrclib' }
}

export async function importLrcFile(trackId: string, filePath: string): Promise<LyricsResult> {
  getTrack(trackId)
  if (extname(filePath).toLowerCase() !== '.lrc' && extname(filePath).toLowerCase() !== '.txt')
    throw new Error('Selecciona un archivo .lrc o .txt')
  const content = await readFile(filePath, 'utf8')
  save(trackId, content, 'manual')
  return { content, source: 'manual' }
}
