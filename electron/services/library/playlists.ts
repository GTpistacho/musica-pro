import type { DatabaseSync } from 'node:sqlite'
import type { Playlist } from '../../../shared/types'

type Row = Record<string, string | number | bigint | null | Uint8Array>

export const PLAYLIST_SCHEMA = `
  CREATE TABLE IF NOT EXISTS playlists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS playlist_tracks (
    playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    PRIMARY KEY (playlist_id, track_id)
  );
`

function cleanName(name: string): string {
  const n = name.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80)
  if (!n) throw new Error('El nombre de la playlist no puede estar vacío')
  return n
}

function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN')
  try {
    const r = fn()
    db.exec('COMMIT')
    return r
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

export function listPlaylists(db: DatabaseSync): Playlist[] {
  const lists = db.prepare('SELECT id, name FROM playlists ORDER BY name COLLATE NOCASE').all() as Row[]
  const items = db.prepare('SELECT playlist_id, track_id FROM playlist_tracks ORDER BY playlist_id, position').all() as Row[]
  const byList = new Map<string, string[]>()
  for (const it of items) {
    const k = String(it.playlist_id)
    byList.set(k, [...(byList.get(k) ?? []), String(it.track_id)])
  }
  return lists.map((l) => ({ id: String(l.id), name: String(l.name), trackIds: byList.get(String(l.id)) ?? [] }))
}

export function createPlaylist(db: DatabaseSync, name: string): string {
  try {
    const r = db.prepare('INSERT INTO playlists (name, created_at) VALUES (?, ?)').run(cleanName(name), Date.now())
    return String(r.lastInsertRowid)
  } catch (e) {
    if (e instanceof Error && /UNIQUE/i.test(e.message)) throw new Error('Ya existe una playlist con ese nombre')
    throw e
  }
}

export function renamePlaylist(db: DatabaseSync, id: string, name: string): void {
  try {
    const r = db.prepare('UPDATE playlists SET name = ? WHERE id = ?').run(cleanName(name), Number(id))
    if (r.changes === 0) throw new Error('Playlist no encontrada')
  } catch (e) {
    if (e instanceof Error && /UNIQUE/i.test(e.message)) throw new Error('Ya existe una playlist con ese nombre')
    throw e
  }
}

export function deletePlaylist(db: DatabaseSync, id: string): void {
  db.prepare('DELETE FROM playlists WHERE id = ?').run(Number(id))
}

/** Añade pistas al final; ignora las que ya están o no existen. */
export function addToPlaylist(db: DatabaseSync, id: string, trackIds: string[]): void {
  if (!db.prepare('SELECT 1 FROM playlists WHERE id = ?').get(Number(id))) throw new Error('Playlist no encontrada')
  transaction(db, () => {
    const max = db.prepare('SELECT COALESCE(MAX(position), -1) AS m FROM playlist_tracks WHERE playlist_id = ?').get(Number(id)) as Row
    let pos = Number(max.m) + 1
    for (const t of trackIds) {
      if (!db.prepare('SELECT 1 FROM tracks WHERE id = ?').get(Number(t))) continue
      const r = db.prepare('INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position) VALUES (?,?,?)').run(Number(id), Number(t), pos)
      if (r.changes > 0) pos++
    }
  })
}

export function removeFromPlaylist(db: DatabaseSync, id: string, trackId: string): void {
  db.prepare('DELETE FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?').run(Number(id), Number(trackId))
}

/** Reordena: `orderedIds` debe contener exactamente las mismas pistas que la playlist. */
export function reorderPlaylist(db: DatabaseSync, id: string, orderedIds: string[]): void {
  const current = (db.prepare('SELECT track_id FROM playlist_tracks WHERE playlist_id = ?').all(Number(id)) as Row[]).map((r) => String(r.track_id))
  const same = orderedIds.length === current.length && new Set(orderedIds).size === orderedIds.length && orderedIds.every((t) => current.includes(t))
  if (!same) throw new Error('El orden no coincide con el contenido actual de la playlist')
  transaction(db, () => {
    orderedIds.forEach((t, i) => db.prepare('UPDATE playlist_tracks SET position = ? WHERE playlist_id = ? AND track_id = ?').run(i, Number(id), Number(t)))
  })
}
