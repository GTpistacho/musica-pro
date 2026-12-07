import { app, BrowserWindow } from 'electron'
import ffmpegStatic from 'ffmpeg-static'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { ChildProcess } from 'node:child_process'
import { IPC } from '../../../shared/ipc'
import type { DownloadJob, DownloadRequest, OnlineResult, ToolStatus } from '../../../shared/types'
import { getDb } from '../database'
import { importPaths, libraryRoot } from '../library'
import { binaryPath, buildArgs, getVersion, installYtdlp, runSearch, runYtdlp, validateUrl } from './ytdlp'

const MAX_CONCURRENT = 2
const jobs = new Map<string, DownloadJob>()
const children = new Map<string, ChildProcess>()

const binDir = () => join(app.getPath('userData'), 'bin')
const ffmpegPath = (): string | null => {
  if (!ffmpegStatic) return null
  // En la app empaquetada los binarios viven fuera del asar.
  const p = ffmpegStatic.replace('app.asar', 'app.asar.unpacked')
  return existsSync(p) ? p : null
}

function emit(job: DownloadJob): void {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.downloadsUpdate, job)
}

function patch(job: DownloadJob, p: Partial<DownloadJob>): void {
  Object.assign(job, p)
  emit(job)
}

export const listJobs = (): DownloadJob[] => [...jobs.values()]

export async function toolStatus(): Promise<ToolStatus> {
  const bin = binaryPath(binDir())
  const version = existsSync(bin) ? await getVersion(bin) : null
  return { ytdlp: { installed: version !== null, version }, ffmpeg: { available: ffmpegPath() !== null } }
}

export const installTools = () => installYtdlp(binDir())

function folderDir(folderId: string | null): string {
  if (folderId === null) return join(libraryRoot(), 'Descargas')
  const row = getDb().prepare('SELECT name FROM folders WHERE id = ?').get(Number(folderId)) as { name: string } | undefined
  if (!row) throw new Error('Carpeta de destino no encontrada')
  return join(libraryRoot(), row.name)
}

export function addJob(req: DownloadRequest): DownloadJob {
  const url = validateUrl(req.url)
  folderDir(req.folderId) // valida el destino ahora
  const job: DownloadJob = {
    ...req, url, id: randomUUID(), title: url, status: 'queued',
    progress: 0, speed: '', eta: '', error: null, trackId: null
  }
  jobs.set(job.id, job)
  emit(job)
  pump()
  return job
}

export function cancelJob(id: string): void {
  const job = jobs.get(id)
  if (!job) return
  if (job.status === 'queued') patch(job, { status: 'canceled' })
  else if (job.status === 'running') {
    patch(job, { status: 'canceled' })
    children.get(id)?.kill('SIGTERM')
  }
}

export function clearFinished(): void {
  for (const [id, j] of jobs) if (j.status !== 'queued' && j.status !== 'running') jobs.delete(id)
}

function pump(): void {
  const running = [...jobs.values()].filter((j) => j.status === 'running').length
  const next = [...jobs.values()].find((j) => j.status === 'queued')
  if (running < MAX_CONCURRENT && next) {
    void run(next).finally(pump)
    pump()
  }
}

async function run(job: DownloadJob): Promise<void> {
  const ffmpeg = ffmpegPath()
  const bin = binaryPath(binDir())
  if (!existsSync(bin) || !ffmpeg) {
    return patch(job, { status: 'error', error: 'Falta yt-dlp o ffmpeg. Instálalo desde la página de Descargas.' })
  }
  patch(job, { status: 'running' })
  const args = buildArgs({ url: job.url, format: job.format, quality: job.quality, outDir: folderDir(job.folderId), ffmpegPath: ffmpeg })
  const { child, done } = runYtdlp(bin, args, {
    onTitle: (title) => patch(job, { title }),
    onProgress: (p) => patch(job, { progress: p.percent, speed: p.speed, eta: p.eta })
  })
  children.set(job.id, child)
  const { file, code, stderr } = await done
  children.delete(job.id)
  if (job.status === 'canceled') return
  if (code !== 0 || !file) {
    const last = stderr.trim().split('\n').filter(Boolean).slice(-2).join(' ')
    return patch(job, { status: 'error', error: last || `yt-dlp terminó con código ${code}` })
  }
  try {
    const [track] = await importPaths([file], job.folderId)
    patch(job, { status: 'done', progress: 100, speed: '', eta: '', trackId: track?.id ?? null })
  } catch (e) {
    patch(job, { status: 'error', error: `Descargado pero no se pudo añadir a la biblioteca: ${(e as Error).message}` })
  }
}

export async function searchOnline(query: string): Promise<OnlineResult[]> {
  const bin = binaryPath(binDir())
  if (!existsSync(bin)) throw new Error('Falta yt-dlp. Instálalo desde la página de Descargas.')
  return runSearch(bin, String(query ?? ''))
}
