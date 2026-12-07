import { app } from 'electron'
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readdir, rename, rmdir, stat, unlink, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { basename, extname, join, resolve, sep } from 'node:path'
import { AUDIO_EXT, MEDIA_SCHEME, VIDEO_EXT } from '../../../shared/ipc'
import type { Folder, Track } from '../../../shared/types'
import { getDb } from '../database'
import * as pl from './playlists'
import { isStemPath, removeStems } from '../separation'

export const libraryRoot = () => join(app.getPath('music'), 'Musica.Pro')
export const coversDir = () => join(app.getPath('userData'), 'covers')

const urlFor = (p: string) => `${MEDIA_SCHEME}://media/?path=${encodeURIComponent(p)}`

type Row = Record<string, string | number | bigint | null | Uint8Array>

function toTrack(r: Row): Track {
  return {
    id: String(r.id),
    path: String(r.path),
    title: String(r.title),
    artist: String(r.artist),
    album: r.album ? String(r.album) : undefined,
    durationSec: Number(r.duration),
    src: urlFor(String(r.path)),
    coverUrl: r.cover_path ? urlFor(String(r.cover_path)) : undefined,
    kind: r.kind === 'video' ? 'video' : 'audio',
    folderId: r.folder_id == null ? null : String(r.folder_id)
  }
}

/** Solo se sirven archivos de la biblioteca o carátulas. */
export function isServable(path: string): boolean {
  const p = resolve(path)
  if (p.startsWith(coversDir() + sep) || isStemPath(p)) return true
  return getDb().prepare('SELECT 1 FROM tracks WHERE path = ?').get(p) !== undefined
}

function sanitizeName(name: string): string {
  const clean = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim().replace(/^\.+/, '')
  if (!clean) throw new Error('Nombre de carpeta no válido')
  return clean.slice(0, 80)
}

// ---------- Pistas ----------
export function listTracks(): Track[] {
  return (getDb().prepare('SELECT * FROM tracks ORDER BY added_at DESC, id DESC').all() as Row[]).map(toTrack)
}

async function readMeta(path: string) {
  const { parseFile } = await import('music-metadata')
  const kind: Track['kind'] = VIDEO_EXT.includes(extname(path).slice(1).toLowerCase()) ? 'video' : 'audio'
  let title = basename(path, extname(path))
  let artist = 'Desconocido'
  let album: string | null = null
  let duration = 0
  let coverPath: string | null = null
  try {
    const m = await parseFile(path, { duration: true })
    title = m.common.title?.trim() || title
    artist = m.common.artist?.trim() || artist
    album = m.common.album?.trim() || null
    duration = m.format.duration ?? 0
    const pic = m.common.picture?.[0]
    if (pic) {
      const ext = pic.format.includes('png') ? 'png' : 'jpg'
      const hash = createHash('sha1').update(pic.data).digest('hex')
      coverPath = join(coversDir(), `${hash}.${ext}`)
      if (!existsSync(coverPath)) {
        await mkdir(coversDir(), { recursive: true })
        await writeFile(coverPath, pic.data)
      }
    }
  } catch (err) {
    console.warn('Metadatos no legibles:', path, err)
  }
  return { title, artist, album, duration, kind, coverPath }
}

export async function importPaths(paths: string[], folderId: string | null = null): Promise<Track[]> {
  const db = getDb()
  const added: Track[] = []
  for (const raw of paths) {
    const path = resolve(raw)
    const ext = extname(path).slice(1).toLowerCase()
    if (![...AUDIO_EXT, ...VIDEO_EXT].includes(ext)) continue
    if (db.prepare('SELECT 1 FROM tracks WHERE path = ?').get(path)) continue
    const m = await readMeta(path)
    const res = db
      .prepare(
        'INSERT INTO tracks (path, title, artist, album, duration, kind, cover_path, added_at, folder_id) VALUES (?,?,?,?,?,?,?,?,?)'
      )
      .run(path, m.title, m.artist, m.album, m.duration, m.kind, m.coverPath, Date.now(), folderId === null ? null : Number(folderId))
    added.push(toTrack(db.prepare('SELECT * FROM tracks WHERE id = ?').get(res.lastInsertRowid) as Row))
  }
  return added
}

export async function importDirectory(dir: string): Promise<Track[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  const files = entries.filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name))
  return importPaths(files)
}

export function removeTrack(id: string): void {
  getDb().prepare('DELETE FROM tracks WHERE id = ?').run(Number(id))
  removeStems(id)
}

export function updateTrack(id: string, patch: { title?: string; artist?: string; album?: string }): Track {
  const db = getDb()
  const cur = db.prepare('SELECT * FROM tracks WHERE id = ?').get(Number(id)) as Row | undefined
  if (!cur) throw new Error('Pista no encontrada')
  db.prepare('UPDATE tracks SET title = ?, artist = ?, album = ? WHERE id = ?').run(
    patch.title?.trim() || String(cur.title),
    patch.artist?.trim() || String(cur.artist),
    patch.album !== undefined ? patch.album.trim() || null : (cur.album as string | null),
    Number(id)
  )
  return toTrack(db.prepare('SELECT * FROM tracks WHERE id = ?').get(Number(id)) as Row)
}

// ---------- Carpetas (reales en disco, dentro de ~/Music/Musica.Pro) ----------
export function listFolders(): Folder[] {
  const rows = getDb()
    .prepare(
      'SELECT f.id, f.name, COUNT(t.id) AS n FROM folders f LEFT JOIN tracks t ON t.folder_id = f.id GROUP BY f.id ORDER BY f.name COLLATE NOCASE'
    )
    .all() as Row[]
  return rows.map((r) => ({ id: String(r.id), name: String(r.name), trackCount: Number(r.n) }))
}

export async function createFolder(name: string): Promise<Folder> {
  const clean = sanitizeName(name)
  await mkdir(join(libraryRoot(), clean), { recursive: true })
  try {
    const res = getDb().prepare('INSERT INTO folders (name) VALUES (?)').run(clean)
    return { id: String(res.lastInsertRowid), name: clean, trackCount: 0 }
  } catch {
    throw new Error('Ya existe una carpeta con ese nombre')
  }
}

export async function renameFolder(id: string, name: string): Promise<void> {
  const db = getDb()
  const clean = sanitizeName(name)
  const cur = db.prepare('SELECT name FROM folders WHERE id = ?').get(Number(id)) as Row | undefined
  if (!cur) throw new Error('Carpeta no encontrada')
  if (db.prepare('SELECT 1 FROM folders WHERE name = ? AND id != ?').get(clean, Number(id)))
    throw new Error('Ya existe una carpeta con ese nombre')
  const oldDir = join(libraryRoot(), String(cur.name))
  const newDir = join(libraryRoot(), clean)
  if (existsSync(oldDir)) await rename(oldDir, newDir)
  else await mkdir(newDir, { recursive: true })
  const tracks = db.prepare('SELECT id, path FROM tracks WHERE folder_id = ?').all(Number(id)) as Row[]
  db.exec('BEGIN')
  try {
    for (const t of tracks) {
      const p = String(t.path)
      if (p.startsWith(oldDir + sep))
        db.prepare('UPDATE tracks SET path = ? WHERE id = ?').run(newDir + p.slice(oldDir.length), t.id)
    }
    db.prepare('UPDATE folders SET name = ? WHERE id = ?').run(clean, Number(id))
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

export async function deleteFolder(id: string): Promise<void> {
  const db = getDb()
  const cur = db.prepare('SELECT name FROM folders WHERE id = ?').get(Number(id)) as Row | undefined
  if (!cur) return
  const n = db.prepare('SELECT COUNT(*) AS n FROM tracks WHERE folder_id = ?').get(Number(id)) as Row
  if (Number(n.n) > 0) throw new Error('La carpeta no está vacía. Mueve primero sus archivos.')
  await rmdir(join(libraryRoot(), String(cur.name))).catch(() => undefined) // solo borra si está vacía
  db.prepare('DELETE FROM folders WHERE id = ?').run(Number(id))
}

async function freePath(dir: string, file: string): Promise<string> {
  const ext = extname(file)
  const base = basename(file, ext)
  let candidate = join(dir, file)
  for (let i = 1; existsSync(candidate); i++) candidate = join(dir, `${base} (${i})${ext}`)
  return candidate
}

/** Mueve el archivo físicamente a la carpeta (o a la raíz de la biblioteca si folderId es null). */
export async function moveTrack(trackId: string, folderId: string | null): Promise<Track> {
  const db = getDb()
  const t = db.prepare('SELECT * FROM tracks WHERE id = ?').get(Number(trackId)) as Row | undefined
  if (!t) throw new Error('Pista no encontrada')
  let destDir = libraryRoot()
  if (folderId !== null) {
    const f = db.prepare('SELECT name FROM folders WHERE id = ?').get(Number(folderId)) as Row | undefined
    if (!f) throw new Error('Carpeta no encontrada')
    destDir = join(libraryRoot(), String(f.name))
  }
  await mkdir(destDir, { recursive: true })
  const src = String(t.path)
  if (resolve(join(src, '..')) !== resolve(destDir)) {
    const dest = await freePath(destDir, basename(src))
    try {
      await rename(src, dest)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EXDEV') throw e
      await copyFile(src, dest)
      await unlink(src)
    }
    db.prepare('UPDATE tracks SET path = ? WHERE id = ?').run(dest, Number(trackId))
  }
  db.prepare('UPDATE tracks SET folder_id = ? WHERE id = ?').run(
    folderId === null ? null : Number(folderId),
    Number(trackId)
  )
  return toTrack(db.prepare('SELECT * FROM tracks WHERE id = ?').get(Number(trackId)) as Row)
}

export async function ensureLibraryRoot(): Promise<void> {
  await mkdir(libraryRoot(), { recursive: true })
  await stat(libraryRoot())
}

/** Aplica una sugerencia: crea la carpeta si no existe y mueve las pistas a ella. */
export async function applySuggestion(name: string, trackIds: string[]): Promise<void> {
  const existing = listFolders().find((f) => f.name.toLowerCase() === sanitizeName(name).toLowerCase())
  const folder = existing ?? (await createFolder(name))
  for (const id of trackIds) await moveTrack(String(id), folder.id)
}

// ---------- Playlists virtuales (no mueven archivos) ----------
export const listPlaylists = () => pl.listPlaylists(getDb())
export const createPlaylist = (name: string) => pl.createPlaylist(getDb(), name)
export const renamePlaylist = (id: string, name: string) => pl.renamePlaylist(getDb(), id, name)
export const deletePlaylist = (id: string) => pl.deletePlaylist(getDb(), id)
export const addToPlaylist = (id: string, trackIds: string[]) => pl.addToPlaylist(getDb(), id, trackIds)
export const removeFromPlaylist = (id: string, trackId: string) => pl.removeFromPlaylist(getDb(), id, trackId)
export const reorderPlaylist = (id: string, ordered: string[]) => pl.reorderPlaylist(getDb(), id, ordered)
