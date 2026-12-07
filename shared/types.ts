export interface Track {
  id: string
  title: string
  artist: string
  album?: string
  durationSec: number
  src: string
  path: string
  coverUrl?: string
  kind: 'audio' | 'video'
  folderId: string | null
}

export interface Folder {
  id: string
  name: string
  trackCount: number
}

export type DownloadFormat = 'mp3' | 'flac' | 'mp4'
export type VideoQuality = '2160' | '1440' | '1080' | '720'

export interface DownloadRequest {
  url: string
  format: DownloadFormat
  quality: VideoQuality // solo aplica a mp4
  folderId: string | null
}

export interface DownloadJob extends DownloadRequest {
  id: string
  title: string
  status: 'queued' | 'running' | 'done' | 'error' | 'canceled'
  progress: number // 0-100
  speed: string
  eta: string
  error: string | null
  trackId: string | null
}

export interface ToolStatus {
  ytdlp: { installed: boolean; version: string | null }
  ffmpeg: { available: boolean }
}

export interface AiStatus {
  hasKey: boolean
  source: 'saved' | 'env' | null
  model: string
}

export interface FolderSuggestion {
  name: string
  reason: string
  trackIds: string[]
}

export interface Recommendation {
  title: string
  artist: string
  reason: string
}

export type UpdateState =
  | { status: 'disabled'; version: string }
  | { status: 'idle' | 'checking' | 'none'; version: string }
  | { status: 'available' | 'downloading'; version: string; next: string; percent: number }
  | { status: 'ready'; version: string; next: string }
  | { status: 'error'; version: string; message: string }

export interface OnlineResult {
  id: string
  title: string
  channel: string
  durationSec: number
  thumbnail: string | null
  url: string
}

export interface Playlist {
  id: string
  name: string
  trackIds: string[] // en orden de reproducción
}

export interface SeparationStatus {
  supported: boolean // hay herramienta para este sistema operativo
  installed: boolean // ejecutable y modelo instalados
}

export interface StemUrls {
  vocals: string
  accompaniment: string
}
