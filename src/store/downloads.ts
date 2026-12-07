import { create } from 'zustand'
import type { DownloadJob, DownloadRequest, ToolStatus } from '@shared/types'
import { useLibrary } from './library'

interface DownloadsState {
  jobs: DownloadJob[]
  tools: ToolStatus | null
  installing: boolean
  error: string | null
  init: () => () => void
  add: (req: DownloadRequest) => Promise<boolean>
  cancel: (id: string) => Promise<void>
  clearFinished: () => Promise<void>
  install: () => Promise<void>
}

const msg = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

export const useDownloads = create<DownloadsState>((set, get) => ({
  jobs: [],
  tools: null,
  installing: false,
  error: null,

  init: () => {
    void window.api.downloads.list().then((jobs) => set({ jobs }))
    void window.api.downloads.tools().then((tools) => set({ tools }))
    return window.api.downloads.onUpdate((job) => {
      const prev = get().jobs.find((j) => j.id === job.id)
      set((s) => ({
        jobs: prev ? s.jobs.map((j) => (j.id === job.id ? { ...job } : j)) : [...s.jobs, { ...job }]
      }))
      // Al terminar una descarga, refresca la biblioteca para que aparezca la pista.
      if (job.status === 'done' && prev?.status !== 'done') void useLibrary.getState().load()
    })
  },
  add: async (req) => {
    try {
      await window.api.downloads.add(req)
      set({ error: null })
      return true
    } catch (e) {
      set({ error: msg(e) })
      return false
    }
  },
  cancel: (id) => window.api.downloads.cancel(id),
  clearFinished: async () => {
    await window.api.downloads.clearFinished()
    set({ jobs: await window.api.downloads.list() })
  },
  install: async () => {
    set({ installing: true, error: null })
    try {
      set({ tools: await window.api.downloads.installTools() })
    } catch (e) {
      set({ error: msg(e) })
    } finally {
      set({ installing: false })
    }
  }
}))
