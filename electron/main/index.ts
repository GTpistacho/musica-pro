import { app, BrowserWindow, shell } from 'electron'
import { join } from 'node:path'
import { loadEnvFiles } from '../services/ai'
import { setupUpdater } from '../services/updater'
import { registerMediaScheme, setupMedia } from './media'

registerMediaScheme()

// En desarrollo se usa el icono de build/; empaquetada, electron-builder lo incrusta.
const devIcon = join(app.getAppPath(), 'build/icon.png')

function createWindow(): void {
  const win = new BrowserWindow({
    ...(app.isPackaged ? {} : { icon: devIcon }),
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#000000',
    title: 'Musica.Pro',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  if (!app.isPackaged && process.platform === 'darwin') app.dock?.setIcon(devIcon)
  loadEnvFiles()
  setupMedia()
  createWindow()
  setupUpdater()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
