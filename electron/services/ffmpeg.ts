import ffmpegStatic from 'ffmpeg-static'
import { existsSync } from 'node:fs'

export const ffmpegPath = (): string | null => {
  if (!ffmpegStatic) return null
  // En la app empaquetada los binarios viven fuera del asar.
  const p = ffmpegStatic.replace('app.asar', 'app.asar.unpacked')
  return existsSync(p) ? p : null
}
