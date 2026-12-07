import { create } from 'zustand'
import type { Folder, Playlist, Track } from '@shared/types'

interface LibraryState {
  tracks: Track[]
  folders: Folder[]
  playlists: Playlist[]
  loaded: boolean
  error: string | null
  load: () => Promise<void>
  addFiles: () => Promise<void>
  addDirectory: () => Promise<void>
  remove: (id: string) => Promise<void>
  update: (id: string, patch: { title?: string; artist?: string; album?: string }) => Promise<void>
  move: (id: string, folderId: string | null) => Promise<void>
  createFolder: (name: string) => Promise<void>
  renameFolder: (id: string, name: string) => Promise<void>
  deleteFolder: (id: string) => Promise<void>
  createPlaylist: (name: string) => Promise<void>
  renamePlaylist: (id: string, name: string) => Promise<void>
  deletePlaylist: (id: string) => Promise<void>
  addToPlaylist: (id: string, trackIds: string[]) => Promise<void>
  removeFromPlaylist: (id: string, trackId: string) => Promise<void>
  reorderPlaylist: (id: string, trackIds: string[]) => Promise<void>
}

const msg = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

export const useLibrary = create<LibraryState>((set, get) => {
  // Ejecuta una acción y refresca el estado; los errores se muestran al usuario.
  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn()
      const { tracks, folders, playlists } = await window.api.library.list()
      set({ tracks, folders, playlists, error: null, loaded: true })
    } catch (e) {
      set({ error: msg(e) })
    }
  }
  return {
    tracks: [],
    folders: [],
    playlists: [],
    loaded: false,
    error: null,
    load: () => run(async () => undefined),
    addFiles: () => run(() => window.api.library.addFiles()),
    addDirectory: () => run(() => window.api.library.addDirectory()),
    remove: (id) => run(() => window.api.library.remove(id)),
    update: (id, patch) => run(() => window.api.library.update(id, patch)),
    move: (id, folderId) => run(() => window.api.library.move(id, folderId)),
    createFolder: (name) => run(() => window.api.folders.create(name)),
    renameFolder: (id, name) => run(() => window.api.folders.rename(id, name)),
    deleteFolder: (id) => run(() => window.api.folders.delete(id)),
    createPlaylist: (name) => run(() => window.api.playlists.create(name)),
    renamePlaylist: (id, name) => run(() => window.api.playlists.rename(id, name)),
    deletePlaylist: (id) => run(() => window.api.playlists.delete(id)),
    addToPlaylist: (id, trackIds) => run(() => window.api.playlists.add(id, trackIds)),
    removeFromPlaylist: (id, trackId) => run(() => window.api.playlists.remove(id, trackId)),
    reorderPlaylist: (id, trackIds) => run(() => window.api.playlists.reorder(id, trackIds))
  }
})
