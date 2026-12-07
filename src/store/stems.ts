import { create } from 'zustand'
import type { SeparationStatus } from '@shared/types'
import { getEngine } from '@/audio-engine/engine'
import { usePlayer } from './player'
import { useFx } from './fx'

type Busy = 'installing' | 'separating' | 'switching' | null

interface StemsState {
  status: SeparationStatus | null
  active: boolean
  level: number // voz que se conserva: 0 = instrumental, 1 = original
  busy: Busy
  error: string | null
  loadStatus: () => Promise<void>
  install: () => Promise<void>
  activate: () => Promise<void>
  deactivate: () => Promise<void>
  setLevel: (v: number) => void
}

const msg = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

export const useStems = create<StemsState>((set, get) => ({
  status: null,
  active: false,
  level: 0,
  busy: null,
  error: null,

  loadStatus: async () => set({ status: await window.api.separation.status() }),

  install: async () => {
    set({ busy: 'installing', error: null })
    try {
      set({ status: await window.api.separation.install() })
    } catch (e) {
      set({ error: msg(e) })
    } finally {
      set({ busy: null })
    }
  },

  activate: async () => {
    const track = usePlayer.getState().current
    if (!track || get().busy) return
    set({ error: null, busy: 'separating' })
    try {
      const cached = await window.api.separation.cached(track.id)
      const urls = cached ?? (await window.api.separation.run(track.id))
      if (usePlayer.getState().current?.id !== track.id) return // el usuario cambió de canción
      set({ busy: 'switching' })
      useFx.getState().setVocal('off') // el filtro rápido no debe sumarse al stem de IA
      await getEngine().enableStems(urls, get().level)
      if (usePlayer.getState().current?.id === track.id) set({ active: true })
    } catch (e) {
      set({ error: msg(e), active: false })
    } finally {
      set({ busy: null })
    }
  },

  deactivate: async () => {
    if (!get().active) return
    set({ active: false })
    try {
      await getEngine().disableStems()
    } catch (e) {
      set({ error: msg(e) })
    }
  },

  setLevel: (v) => {
    set({ level: v })
    if (get().active) getEngine().setStemVocalLevel(v)
  }
}))

// Al cambiar de pista el motor descarta los stems: el estado vuelve a "apagado".
usePlayer.subscribe((s, prev) => {
  if (s.current?.id !== prev.current?.id) useStems.setState({ active: false, error: null })
})
