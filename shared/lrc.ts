export interface LyricLine {
  time: number // segundos; -1 si la letra no está sincronizada
  text: string
}

export interface ParsedLyrics {
  lines: LyricLine[]
  synced: boolean
}

const TS = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g

/** Parsea formato LRC. Si no hay marcas de tiempo, devuelve el texto plano sin sincronizar. */
export function parseLrc(raw: string): ParsedLyrics {
  const text = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const offsetMatch = text.match(/^\[offset:\s*(-?\d+)\s*\]/im)
  const offset = offsetMatch ? Number(offsetMatch[1]) / 1000 : 0
  const timed: LyricLine[] = []
  const plain: string[] = []

  for (const line of text.split('\n')) {
    const stamps = [...line.matchAll(TS)]
    const content = line.replace(TS, '').trim()
    if (stamps.length === 0) {
      // Etiquetas de metadatos como [ar:Artista] se ignoran.
      if (!/^\[[a-z]+:.*\]$/i.test(line.trim())) plain.push(line.trim())
      continue
    }
    for (const m of stamps) {
      const frac = m[3] ? Number(m[3]) / 10 ** m[3].length : 0
      const time = Number(m[1]) * 60 + Number(m[2]) + frac + offset
      timed.push({ time: Math.max(0, time), text: content })
    }
  }

  if (timed.length > 0) {
    timed.sort((a, b) => a.time - b.time)
    return { lines: timed, synced: true }
  }
  return { lines: plain.filter(Boolean).map((t) => ({ time: -1, text: t })), synced: false }
}

/** Índice de la línea activa para la posición dada (-1 si aún no empieza). */
export function activeLineIndex(lines: LyricLine[], position: number): number {
  let lo = 0
  let hi = lines.length - 1
  let ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].time <= position) {
      ans = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return ans
}
