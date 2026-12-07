import { app, BrowserWindow } from 'electron'
import { autoUpdater } from 'electron-updater'
import { IPC } from '../../../shared/ipc'
import type { UpdateState } from '../../../shared/types'

const version = app.getVersion()
let state: UpdateState = app.isPackaged ? { status: 'idle', version } : { status: 'disabled', version }

function set(s: UpdateState): void {
  state = s
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.updateState, s)
}

export const getUpdateState = (): UpdateState => state

export function setupUpdater(): void {
  if (!app.isPackaged) return // en desarrollo no hay app-update.yml
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.on('checking-for-update', () => set({ status: 'checking', version }))
  autoUpdater.on('update-not-available', () => set({ status: 'none', version }))
  autoUpdater.on('update-available', (i) => set({ status: 'available', version, next: i.version, percent: 0 }))
  autoUpdater.on('download-progress', (p) => {
    if (state.status === 'available' || state.status === 'downloading')
      set({ status: 'downloading', version, next: state.next, percent: p.percent })
  })
  autoUpdater.on('update-downloaded', (i) => set({ status: 'ready', version, next: i.version }))
  autoUpdater.on('error', (e) => set({ status: 'error', version, message: String(e?.message ?? e).slice(0, 200) }))

  void checkForUpdates()
  setInterval(() => void checkForUpdates(), 4 * 60 * 60 * 1000)
}

export async function checkForUpdates(): Promise<void> {
  if (!app.isPackaged) return
  try {
    await autoUpdater.checkForUpdates()
  } catch (e) {
    set({ status: 'error', version, message: String((e as Error).message).slice(0, 200) })
  }
}

export function installUpdate(): void {
  if (state.status === 'ready') autoUpdater.quitAndInstall()
}
