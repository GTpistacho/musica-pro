import { dialog, ipcMain, net, protocol } from 'electron'
import { pathToFileURL } from 'node:url'
import { AUDIO_EXT, IPC, MEDIA_SCHEME, VIDEO_EXT } from '../../shared/ipc'
import {
  addToPlaylist, applySuggestion, createFolder, createPlaylist, deleteFolder, deletePlaylist, listPlaylists, removeFromPlaylist, renamePlaylist, reorderPlaylist, ensureLibraryRoot, importDirectory, importPaths, isServable,
  listFolders, listTracks, moveTrack, removeTrack, renameFolder, updateTrack
} from '../services/library'
import { cachedStems, installSeparation, separateTrack, separationStatus } from '../services/separation'
import { aiStatus, recommend, saveKey, suggestOrganization } from '../services/ai'
import { checkForUpdates, getUpdateState, installUpdate } from '../services/updater'
import { addJob, cancelJob, clearFinished, installTools, listJobs, searchOnline, toolStatus } from '../services/downloader'
import { getLyrics, importLrcFile } from '../services/lyrics'

export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: MEDIA_SCHEME,
      privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true }
    }
  ])
}

export function setupMedia(): void {
  protocol.handle(MEDIA_SCHEME, async (request) => {
    const path = new URL(request.url).searchParams.get('path')
    if (!path || !isServable(path)) return new Response('Forbidden', { status: 403 })
    const res = await net.fetch(pathToFileURL(path).toString(), {
      headers: request.headers,
      method: request.method
    })
    const headers = new Headers(res.headers)
    // Necesario para que Web Audio pueda procesar el medio (origen distinto).
    headers.set('Access-Control-Allow-Origin', '*')
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
  })

  void ensureLibraryRoot()

  ipcMain.handle(IPC.libraryList, () => ({ tracks: listTracks(), folders: listFolders(), playlists: listPlaylists() }))
  ipcMain.handle(IPC.libraryAddFiles, async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Añadir música o video',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Audio y video', extensions: [...AUDIO_EXT, ...VIDEO_EXT] }]
    })
    return canceled ? [] : importPaths(filePaths)
  })
  ipcMain.handle(IPC.libraryAddDirectory, async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Añadir carpeta de música',
      properties: ['openDirectory']
    })
    return canceled ? [] : importDirectory(filePaths[0])
  })
  ipcMain.handle(IPC.libraryRemove, (_e, id: string) => removeTrack(String(id)))
  ipcMain.handle(IPC.libraryUpdate, (_e, id: string, patch) => updateTrack(String(id), patch ?? {}))
  ipcMain.handle(IPC.libraryMove, (_e, id: string, folderId: string | null) =>
    moveTrack(String(id), folderId === null ? null : String(folderId))
  )
  ipcMain.handle(IPC.searchOnline, (_e, q: string) => searchOnline(String(q ?? '')))
  ipcMain.handle(IPC.downloadsList, () => listJobs())
  ipcMain.handle(IPC.downloadsAdd, (_e, req) => addJob(req))
  ipcMain.handle(IPC.downloadsCancel, (_e, id: string) => cancelJob(String(id)))
  ipcMain.handle(IPC.downloadsClear, () => clearFinished())
  ipcMain.handle(IPC.downloadsTools, () => toolStatus())
  ipcMain.handle(IPC.downloadsInstall, async () => {
    await installTools()
    return toolStatus()
  })
  ipcMain.handle(IPC.separationStatus, () => separationStatus())
  ipcMain.handle(IPC.separationInstall, () => installSeparation())
  ipcMain.handle(IPC.separationRun, (_e, id: string) => separateTrack(String(id)))
  ipcMain.handle(IPC.separationCached, (_e, id: string) => cachedStems(String(id)))
  ipcMain.handle(IPC.aiStatus, () => aiStatus())
  ipcMain.handle(IPC.aiSaveKey, (_e, key: string) => saveKey(String(key ?? '')))
  ipcMain.handle(IPC.aiOrganize, () => suggestOrganization())
  ipcMain.handle(IPC.aiApply, (_e, name: string, ids: string[]) =>
    applySuggestion(String(name), Array.isArray(ids) ? ids.map(String) : [])
  )
  ipcMain.handle(IPC.aiRecommend, () => recommend())
  ipcMain.handle(IPC.updateGet, () => getUpdateState())
  ipcMain.handle(IPC.updateCheck, () => checkForUpdates())
  ipcMain.handle(IPC.updateInstall, () => installUpdate())
  ipcMain.handle(IPC.lyricsGet, (_e, id: string, opts?: { refresh?: boolean }) =>
    getLyrics(String(id), { refresh: Boolean(opts?.refresh) })
  )
  ipcMain.handle(IPC.lyricsImport, async (_e, id: string) => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Importar letra (.lrc)',
      properties: ['openFile'],
      filters: [{ name: 'Letras', extensions: ['lrc', 'txt'] }]
    })
    return canceled ? null : importLrcFile(String(id), filePaths[0])
  })
  ipcMain.handle(IPC.playlistsCreate, (_e, name: string) => createPlaylist(String(name ?? '')))
  ipcMain.handle(IPC.playlistsRename, (_e, id: string, name: string) => renamePlaylist(String(id), String(name ?? '')))
  ipcMain.handle(IPC.playlistsDelete, (_e, id: string) => deletePlaylist(String(id)))
  ipcMain.handle(IPC.playlistsAdd, (_e, id: string, ids: string[]) =>
    addToPlaylist(String(id), Array.isArray(ids) ? ids.map(String) : [])
  )
  ipcMain.handle(IPC.playlistsRemove, (_e, id: string, trackId: string) => removeFromPlaylist(String(id), String(trackId)))
  ipcMain.handle(IPC.playlistsReorder, (_e, id: string, ids: string[]) =>
    reorderPlaylist(String(id), Array.isArray(ids) ? ids.map(String) : [])
  )
  ipcMain.handle(IPC.foldersCreate, (_e, name: string) => createFolder(String(name)))
  ipcMain.handle(IPC.foldersRename, (_e, id: string, name: string) => renameFolder(String(id), String(name)))
  ipcMain.handle(IPC.foldersDelete, (_e, id: string) => deleteFolder(String(id)))
}
