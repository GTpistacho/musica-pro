import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type LyricsResult } from '../../shared/ipc'
import type { SeparationStatus, StemUrls, Playlist, OnlineResult, AiStatus, FolderSuggestion, Recommendation, UpdateState, DownloadJob, DownloadRequest, Folder, ToolStatus, Track } from '../../shared/types'

const call = <T>(channel: string, ...args: unknown[]): Promise<T> => ipcRenderer.invoke(channel, ...args)

contextBridge.exposeInMainWorld('api', {
  platform: process.platform,
  library: {
    list: () => call<{ tracks: Track[]; folders: Folder[]; playlists: Playlist[] }>(IPC.libraryList),
    addFiles: () => call<Track[]>(IPC.libraryAddFiles),
    addDirectory: () => call<Track[]>(IPC.libraryAddDirectory),
    remove: (id: string) => call<void>(IPC.libraryRemove, id),
    update: (id: string, patch: { title?: string; artist?: string; album?: string }) =>
      call<Track>(IPC.libraryUpdate, id, patch),
    move: (id: string, folderId: string | null) => call<Track>(IPC.libraryMove, id, folderId)
  },
  downloads: {
    list: () => call<DownloadJob[]>(IPC.downloadsList),
    add: (req: DownloadRequest) => call<DownloadJob>(IPC.downloadsAdd, req),
    cancel: (id: string) => call<void>(IPC.downloadsCancel, id),
    clearFinished: () => call<void>(IPC.downloadsClear),
    tools: () => call<ToolStatus>(IPC.downloadsTools),
    installTools: () => call<ToolStatus>(IPC.downloadsInstall),
    onUpdate: (cb: (job: DownloadJob) => void) => {
      const h = (_: unknown, job: DownloadJob) => cb(job)
      ipcRenderer.on(IPC.downloadsUpdate, h)
      return () => ipcRenderer.removeListener(IPC.downloadsUpdate, h)
    }
  },
  separation: {
    status: () => call<SeparationStatus>(IPC.separationStatus),
    install: () => call<SeparationStatus>(IPC.separationInstall),
    run: (trackId: string) => call<StemUrls>(IPC.separationRun, trackId),
    cached: (trackId: string) => call<StemUrls | null>(IPC.separationCached, trackId)
  },
  search: {
    online: (query: string) => call<OnlineResult[]>(IPC.searchOnline, query)
  },
  ai: {
    status: () => call<AiStatus>(IPC.aiStatus),
    saveKey: (key: string) => call<AiStatus>(IPC.aiSaveKey, key),
    organize: () => call<FolderSuggestion[]>(IPC.aiOrganize),
    apply: (name: string, trackIds: string[]) => call<void>(IPC.aiApply, name, trackIds),
    recommend: () => call<Recommendation[]>(IPC.aiRecommend)
  },
  update: {
    get: () => call<UpdateState>(IPC.updateGet),
    check: () => call<void>(IPC.updateCheck),
    install: () => call<void>(IPC.updateInstall),
    onState: (cb: (s: UpdateState) => void) => {
      const h = (_: unknown, s: UpdateState) => cb(s)
      ipcRenderer.on(IPC.updateState, h)
      return () => ipcRenderer.removeListener(IPC.updateState, h)
    }
  },
  lyrics: {
    get: (id: string, opts?: { refresh?: boolean }) => call<LyricsResult>(IPC.lyricsGet, id, opts),
    importFile: (id: string) => call<LyricsResult | null>(IPC.lyricsImport, id)
  },
  playlists: {
    create: (name: string) => call<string>(IPC.playlistsCreate, name),
    rename: (id: string, name: string) => call<void>(IPC.playlistsRename, id, name),
    delete: (id: string) => call<void>(IPC.playlistsDelete, id),
    add: (id: string, trackIds: string[]) => call<void>(IPC.playlistsAdd, id, trackIds),
    remove: (id: string, trackId: string) => call<void>(IPC.playlistsRemove, id, trackId),
    reorder: (id: string, trackIds: string[]) => call<void>(IPC.playlistsReorder, id, trackIds)
  },
  folders: {
    create: (name: string) => call<Folder>(IPC.foldersCreate, name),
    rename: (id: string, name: string) => call<void>(IPC.foldersRename, id, name),
    delete: (id: string) => call<void>(IPC.foldersDelete, id)
  }
})
