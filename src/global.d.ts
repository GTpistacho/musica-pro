import type { LyricsResult } from '@shared/ipc'
import type { SeparationStatus, StemUrls, Playlist, OnlineResult, AiStatus, FolderSuggestion, Recommendation, UpdateState, DownloadJob, DownloadRequest, Folder, ToolStatus, Track } from '@shared/types'

declare global {
  interface Window {
    api: {
      platform: string
      library: {
        list: () => Promise<{ tracks: Track[]; folders: Folder[]; playlists: Playlist[] }>
        addFiles: () => Promise<Track[]>
        addDirectory: () => Promise<Track[]>
        remove: (id: string) => Promise<void>
        update: (id: string, patch: { title?: string; artist?: string; album?: string }) => Promise<Track>
        move: (id: string, folderId: string | null) => Promise<Track>
      }
      downloads: {
        list: () => Promise<DownloadJob[]>
        add: (req: DownloadRequest) => Promise<DownloadJob>
        cancel: (id: string) => Promise<void>
        clearFinished: () => Promise<void>
        tools: () => Promise<ToolStatus>
        installTools: () => Promise<ToolStatus>
        onUpdate: (cb: (job: DownloadJob) => void) => () => void
      }
      separation: {
        status: () => Promise<SeparationStatus>
        install: () => Promise<SeparationStatus>
        run: (trackId: string) => Promise<StemUrls>
        cached: (trackId: string) => Promise<StemUrls | null>
      }
      search: {
        online: (query: string) => Promise<OnlineResult[]>
      }
      ai: {
        status: () => Promise<AiStatus>
        saveKey: (key: string) => Promise<AiStatus>
        organize: () => Promise<FolderSuggestion[]>
        apply: (name: string, trackIds: string[]) => Promise<void>
        recommend: () => Promise<Recommendation[]>
      }
      update: {
        get: () => Promise<UpdateState>
        check: () => Promise<void>
        install: () => Promise<void>
        onState: (cb: (s: UpdateState) => void) => () => void
      }
      lyrics: {
        get: (id: string, opts?: { refresh?: boolean }) => Promise<LyricsResult>
        importFile: (id: string) => Promise<LyricsResult | null>
      }
      playlists: {
        create: (name: string) => Promise<string>
        rename: (id: string, name: string) => Promise<void>
        delete: (id: string) => Promise<void>
        add: (id: string, trackIds: string[]) => Promise<void>
        remove: (id: string, trackId: string) => Promise<void>
        reorder: (id: string, trackIds: string[]) => Promise<void>
      }
      folders: {
        create: (name: string) => Promise<Folder>
        rename: (id: string, name: string) => Promise<void>
        delete: (id: string) => Promise<void>
      }
    }
  }
}
export {}
