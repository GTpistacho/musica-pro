/** Minúsculas y sin acentos, para que "cancion" encuentre "Canción". */
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function matches(haystack: string[], query: string): boolean {
  const tokens = norm(query).split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return false
  const text = norm(haystack.join(' '))
  return tokens.every((t) => text.includes(t))
}
