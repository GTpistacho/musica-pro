export const IPC = {
  libraryList: 'library:list',
  libraryAddFiles: 'library:add-files',
  libraryAddDirectory: 'library:add-directory',
  libraryRemove: 'library:remove',
  libraryUpdate: 'library:update',
  libraryMove: 'library:move',
  playlistsCreate: 'playlists:create',
  playlistsRename: 'playlists:rename',
  playlistsDelete: 'playlists:delete',
  playlistsAdd: 'playlists:add',
  playlistsRemove: 'playlists:remove',
  playlistsReorder: 'playlists:reorder',
  foldersList: 'folders:list',
  foldersCreate: 'folders:create',
  foldersRename: 'folders:rename',
  foldersDelete: 'folders:delete',
  downloadsList: 'downloads:list',
  downloadsAdd: 'downloads:add',
  downloadsCancel: 'downloads:cancel',
  downloadsClear: 'downloads:clear',
  downloadsTools: 'downloads:tools',
  downloadsInstall: 'downloads:install',
  searchOnline: 'search:online',
  downloadsUpdate: 'downloads:update',
  aiStatus: 'ai:status',
  aiSaveKey: 'ai:save-key',
  aiOrganize: 'ai:organize',
  aiApply: 'ai:apply',
  aiRecommend: 'ai:recommend',
  updateState: 'update:state',
  updateGet: 'update:get',
  updateCheck: 'update:check',
  updateInstall: 'update:install',
  separationStatus: 'separation:status',
  separationInstall: 'separation:install',
  separationRun: 'separation:run',
  separationCached: 'separation:cached',
  lyricsGet: 'lyrics:get',
  lyricsImport: 'lyrics:import'
} as const

export const MEDIA_SCHEME = 'musicapro'
export const VIDEO_EXT = ['mp4', 'mkv', 'webm', 'mov']
export const AUDIO_EXT = ['mp3', 'flac', 'wav', 'ogg', 'm4a', 'aac', 'opus']

export interface LyricsResult {
  content: string | null
  source: 'file' | 'cache' | 'lrclib' | 'manual' | null
}
