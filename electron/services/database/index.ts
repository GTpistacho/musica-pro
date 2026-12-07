import { app } from 'electron'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { PLAYLIST_SCHEMA } from '../library/playlists'

let db: DatabaseSync | null = null

export function getDb(): DatabaseSync {
  if (db) return db
  db = new DatabaseSync(join(app.getPath('userData'), 'musicapro.db'))
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS tracks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      path TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      artist TEXT NOT NULL DEFAULT 'Desconocido',
      album TEXT,
      duration REAL NOT NULL DEFAULT 0,
      kind TEXT NOT NULL,
      cover_path TEXT,
      folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL,
      added_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lyrics (
      track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      source TEXT NOT NULL
    );
    ${PLAYLIST_SCHEMA}
  `)
  return db
}
