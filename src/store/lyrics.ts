import { create } from 'zustand'
import { parseLrc, type LyricLine } from '@shared/lrc'
import type { LyricsResult } from '@shared/ipc'

interface LyricsState {
  trackId: string | null
  status: 'idle' | 'loading' | 'ready' | 'none' | 'error'
  lines: LyricLine[]
  synced: boolean
  source: LyricsResult['source']
  error: string | null
  load: (trackId: string | null, refresh?: boolean) => Promise<void>
  importFile: () => Promise<void>
}

const errMsg = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

export const useLyrics = create<LyricsState>((set, get) => {
  const apply = (id: string, r: LyricsResult) => {
    if (get().trackId !== id) return // respuesta obsoleta: ya cambió la pista
    if (!r.content) return set({ status: 'none', lines: [], synced: false, source: null, error: null })
    const p = parseLrc(r.content)
    set(p.lines.length
      ? { status: 'ready', lines: p.lines, synced: p.synced, source: r.source, error: null }
      : { status: 'none', lines: [], synced: false, source: null, error: null })
  }
  return {
    trackId: null,
    status: 'idle',
    lines: [],
    synced: false,
    source: null,
    error: null,
    load: async (trackId, refresh = false) => {
      set({ trackId, status: trackId ? 'loading' : 'idle', lines: [], synced: false, source: null, error: null })
      if (!trackId) return
      try {
        apply(trackId, await window.api.lyrics.get(trackId, { refresh }))
      } catch (e) {
        if (get().trackId === trackId) set({ status: 'error', error: errMsg(e) })
      }
    },
    importFile: async () => {
      const id = get().trackId
      if (!id) return
      try {
        const r = await window.api.lyrics.importFile(id)
        if (r) apply(id, r)
      } catch (e) {
        set({ error: errMsg(e) })
      }
    }
  }
})
