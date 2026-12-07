import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { MEDIA_SCHEME } from '../../../shared/ipc'
import type { SeparationStatus, StemUrls } from '../../../shared/types'
import { getDb } from '../database'
import { ffmpegPath } from '../ffmpeg'
import { modelDir, separationDir, stemsDir, toolDir } from './paths'
import { MODEL, downloadVerified, extractTarBz2, runSeparation, separationArgs, toolAsset } from './sherpa'

const urlFor = (p: string) => `${MEDIA_SCHEME}://media/?path=${encodeURIComponent(p)}`
const exePath = () => {
  const a = toolAsset()
  return a ? join(toolDir(), 'bin', a.exe) : null
}
const modelFiles = () => ({ vocals: join(modelDir(), 'vocals.fp16.onnx'), acc: join(modelDir(), 'accompaniment.fp16.onnx') })

export function separationStatus(): SeparationStatus {
  const exe = exePath()
  const m = modelFiles()
  return { supported: exe !== null, installed: !!exe && existsSync(exe) && existsSync(m.vocals) && existsSync(m.acc) }
}

let installing: Promise<SeparationStatus> | null = null

/** Descarga ejecutable y modelo desde GitHub Releases, verificando SHA-256 fijados en el código. */
export function installSeparation(): Promise<SeparationStatus> {
  installing ??= (async () => {
    const tool = toolAsset()
    if (!tool) throw new Error('El separador de voz no está disponible para este sistema operativo')
    const tmp = join(separationDir(), 'downloads')
    try {
      await mkdir(tmp, { recursive: true })
      const toolArc = join(tmp, 'tool.tar.bz2')
      const modelArc = join(tmp, 'model.tar.bz2')
      await downloadVerified(tool.url, tool.sha256, toolArc)
      await downloadVerified(MODEL.url, MODEL.sha256, modelArc)
      await rm(toolDir(), { recursive: true, force: true })
      await rm(modelDir(), { recursive: true, force: true })
      await mkdir(toolDir(), { recursive: true })
      await mkdir(modelDir(), { recursive: true })
      await extractTarBz2(toolArc, toolDir())
      await extractTarBz2(modelArc, modelDir())
      if (!separationStatus().installed) throw new Error('La instalación terminó pero faltan archivos')
      return separationStatus()
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })().finally(() => {
    installing = null
  })
  return installing
}

function runFfmpeg(args: string[]): Promise<void> {
  const ff = ffmpegPath()
  if (!ff) return Promise.reject(new Error('ffmpeg no está disponible'))
  return new Promise((resolveP, reject) => {
    const p = spawn(ff, ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', (d: Buffer) => (err = (err + d.toString()).slice(-1000)))
    p.on('error', (e) => reject(e))
    p.on('close', (c) => (c === 0 ? resolveP() : reject(new Error(`ffmpeg falló: ${err.trim().split('\n').slice(-1)[0]}`))))
  })
}

type Row = Record<string, string | number | bigint | null | Uint8Array>

const inFlight = new Map<string, Promise<StemUrls>>()

/** Separa una pista (una sola vez: queda en caché hasta que cambie el archivo o se quite de la biblioteca). */
export function separateTrack(trackId: string): Promise<StemUrls> {
  const running = inFlight.get(trackId)
  if (running) return running
  const p = doSeparate(trackId).finally(() => inFlight.delete(trackId))
  inFlight.set(trackId, p)
  return p
}

async function doSeparate(trackId: string): Promise<StemUrls> {
  const t = getDb().prepare('SELECT path, kind FROM tracks WHERE id = ?').get(Number(trackId)) as Row | undefined
  if (!t) throw new Error('Pista no encontrada')
  if (t.kind !== 'audio') throw new Error('La separación con IA solo está disponible para archivos de audio')
  if (!separationStatus().installed) throw new Error('Instala primero el separador de voz')

  const src = String(t.path)
  const st = await stat(src)
  const key = `${st.size}-${Math.floor(st.mtimeMs)}`
  const dir = join(stemsDir(), String(Number(trackId)))
  const vocals = join(dir, 'vocals.flac')
  const acc = join(dir, 'accompaniment.flac')
  const keyFile = join(dir, 'key.txt')

  if (existsSync(vocals) && existsSync(acc) && (await readFile(keyFile, 'utf8').catch(() => '')) === key) {
    return { vocals: urlFor(vocals), accompaniment: urlFor(acc) }
  }

  await rm(dir, { recursive: true, force: true })
  await mkdir(dir, { recursive: true })
  const work = await mkdtemp(join(dir, 'work-'))
  try {
    const input = join(work, 'in.wav')
    const outV = join(work, 'v.wav')
    const outA = join(work, 'a.wav')
    // El modelo espera WAV estéreo a 44,1 kHz.
    await runFfmpeg(['-i', src, '-vn', '-ac', '2', '-ar', '44100', '-c:a', 'pcm_s16le', input])
    const m = modelFiles()
    await runSeparation(
      exePath()!,
      toolDir(),
      separationArgs({ vocalsModel: m.vocals, accompanimentModel: m.acc, input, outVocals: outV, outAcc: outA, threads: 4 })
    )
    await runFfmpeg(['-i', outV, '-c:a', 'flac', vocals])
    await runFfmpeg(['-i', outA, '-c:a', 'flac', acc])
    await writeFile(keyFile, key)
    return { vocals: urlFor(vocals), accompaniment: urlFor(acc) }
  } catch (e) {
    await rm(dir, { recursive: true, force: true })
    throw e
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

export async function cachedStems(trackId: string): Promise<StemUrls | null> {
  try {
    const t = getDb().prepare('SELECT path FROM tracks WHERE id = ?').get(Number(trackId)) as Row | undefined
    if (!t) return null
    const st = await stat(String(t.path))
    const dir = join(stemsDir(), String(Number(trackId)))
    const vocals = join(dir, 'vocals.flac')
    const acc = join(dir, 'accompaniment.flac')
    if (existsSync(vocals) && existsSync(acc) && (await readFile(join(dir, 'key.txt'), 'utf8')) === `${st.size}-${Math.floor(st.mtimeMs)}`)
      return { vocals: urlFor(vocals), accompaniment: urlFor(acc) }
  } catch {
    /* sin caché */
  }
  return null
}

export function removeStems(trackId: string): void {
  void rm(join(stemsDir(), String(Number(trackId))), { recursive: true, force: true })
}

export const isStemPath = (p: string) => resolve(p).startsWith(stemsDir() + '/') || resolve(p).startsWith(stemsDir() + '\\')
