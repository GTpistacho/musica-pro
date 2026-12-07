import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { dirname, join, delimiter } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

// Versión fijada: los hashes SHA-256 de abajo corresponden exactamente a estos archivos.
const TOOL_BASE = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.3'
const MODEL_BASE = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/source-separation-models'

export interface Asset {
  url: string
  sha256: string
}

/** Spleeter 2 stems (fp16). SHA-256 calculado al descargarlo; tamaño 35 271 738 bytes. */
export const MODEL: Asset = {
  url: `${MODEL_BASE}/sherpa-onnx-spleeter-2stems-fp16.tar.bz2`,
  sha256: 'd54561979bd2e08a51e7dbd99ac36bb47564e089eefd403636dbca93e811bba2'
}

// Digests publicados por GitHub para cada archivo de la release v2.0.3.
// Solo macOS arm64 se ha probado de extremo a extremo; el resto está sin verificar en ejecución.
const TOOLS: Record<string, Asset & { exe: string }> = {
  'darwin-arm64': { url: `${TOOL_BASE}/sherpa-onnx-v2.0.3-osx-arm64-shared.tar.bz2`, sha256: '14afb4ed15dc4f376c69be5a795039824e47f5ffcfc2488556f796ecaf420d07', exe: 'sherpa-onnx-offline-source-separation' },
  'darwin-x64': { url: `${TOOL_BASE}/sherpa-onnx-v2.0.3-osx-universal2-shared.tar.bz2`, sha256: '563e084981190996f3f5620000b1c62447182ff01ff39dea1158df9dc4fd229c', exe: 'sherpa-onnx-offline-source-separation' },
  'linux-x64': { url: `${TOOL_BASE}/sherpa-onnx-v2.0.3-linux-x64-shared.tar.bz2`, sha256: '615b1bf0140bf09051c15fde6579e48543696352ebd477217d2e69b49d9aec13', exe: 'sherpa-onnx-offline-source-separation' },
  'win32-x64': { url: `${TOOL_BASE}/sherpa-onnx-v2.0.3-win-x64-shared-MT-Release.tar.bz2`, sha256: '1d2414ac8921f718ba3188782f80475f525a3d82eeb59cef75ceb9360fbf8182', exe: 'sherpa-onnx-offline-source-separation.exe' }
}

export function toolAsset(platform = process.platform, arch = process.arch) {
  return TOOLS[`${platform}-${arch}`] ?? null
}

/** Descarga en streaming, verifica el SHA-256 y solo entonces coloca el archivo en su destino. */
export async function downloadVerified(url: string, sha256: string, dest: string): Promise<void> {
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(600_000) })
  if (!res.ok || !res.body) throw new Error(`Descarga fallida (${res.status}) desde ${new URL(url).host}`)
  await mkdir(dirname(dest), { recursive: true })
  const tmp = `${dest}.part`
  const hash = createHash('sha256')
  try {
    const source = Readable.fromWeb(res.body as import('node:stream/web').ReadableStream<Uint8Array>)
    source.on('data', (chunk: Buffer) => hash.update(chunk))
    await pipeline(source, createWriteStream(tmp))
    if (hash.digest('hex') !== sha256) throw new Error('El checksum no coincide; se descartó el archivo descargado')
    await rm(dest, { force: true })
    await rename(tmp, dest)
  } catch (e) {
    await rm(tmp, { force: true })
    throw e
  }
}

/** Extrae un .tar.bz2 con el `tar` del sistema (disponible en macOS, Linux y Windows 10+). */
export function extractTarBz2(archive: string, destDir: string, stripComponents = 1): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn('tar', ['-xjf', archive, '-C', destDir, `--strip-components=${stripComponents}`, '--exclude=*/include'], {
      stdio: ['ignore', 'ignore', 'pipe']
    })
    let err = ''
    p.stderr.on('data', (d: Buffer) => (err = (err + d.toString()).slice(-1000)))
    p.on('error', (e) => reject(new Error(`No se pudo ejecutar tar: ${e.message}`)))
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`tar falló (${code}): ${err.trim()}`))))
  })
}

export function separationArgs(i: { vocalsModel: string; accompanimentModel: string; input: string; outVocals: string; outAcc: string; threads: number }): string[] {
  return [
    `--spleeter-vocals=${i.vocalsModel}`,
    `--spleeter-accompaniment=${i.accompanimentModel}`,
    `--num-threads=${i.threads}`,
    `--input-wav=${i.input}`,
    `--output-vocals-wav=${i.outVocals}`,
    `--output-accompaniment-wav=${i.outAcc}`
  ]
}

export function runSeparation(exe: string, toolDir: string, args: string[], timeoutMs = 20 * 60_000): Promise<void> {
  const libDirs = [join(toolDir, 'lib'), join(toolDir, 'bin')]
  const env = { ...process.env }
  // Por si el sistema no resuelve las bibliotecas junto al ejecutable (Windows/Linux).
  if (process.platform === 'win32') env.PATH = [...libDirs, env.PATH ?? ''].join(delimiter)
  if (process.platform === 'linux') env.LD_LIBRARY_PATH = [...libDirs, env.LD_LIBRARY_PATH ?? ''].join(delimiter)
  return new Promise((resolve, reject) => {
    const p = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe'], env })
    let err = ''
    const timer = setTimeout(() => {
      p.kill('SIGTERM')
      reject(new Error('La separación tardó demasiado y se canceló'))
    }, timeoutMs)
    p.stderr.on('data', (d: Buffer) => (err = (err + d.toString()).slice(-2000)))
    p.on('error', (e) => {
      clearTimeout(timer)
      reject(new Error(`No se pudo ejecutar el separador: ${e.message}`))
    })
    p.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error(`El separador terminó con código ${code}: ${err.trim().split('\n').slice(-2).join(' ')}`))
    })
  })
}
