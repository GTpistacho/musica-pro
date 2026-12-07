import { useEffect, useMemo, useRef } from 'react'
import { activeLineIndex } from '@shared/lrc'
import { useLyrics } from '@/store/lyrics'
import { usePlayer } from '@/store/player'

const sourceLabel = { file: 'archivo .lrc', cache: 'guardada', lrclib: 'LRCLIB', manual: 'importada' } as const

export default function LyricsView({ large = false }: { large?: boolean }) {
  const { status, lines, synced, source, error } = useLyrics()
  const position = usePlayer((s) => s.position)
  const seek = usePlayer((s) => s.seek)
  const active = useMemo(() => (synced ? activeLineIndex(lines, position) : -1), [synced, lines, position])
  const refs = useRef<(HTMLParagraphElement | null)[]>([])

  useEffect(() => {
    if (active >= 0) refs.current[active]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [active])

  if (status === 'idle') return <p className="text-muted">Reproduce una canción para ver su letra.</p>
  if (status === 'loading') return <p className="text-muted">Buscando letra…</p>
  if (status === 'error') return <p className="text-red-400" role="alert">No se pudo obtener la letra: {error}</p>
  if (status === 'none') return <p className="text-muted">No se encontró letra para esta canción.</p>

  return (
    <div>
      <ol className={`flex flex-col ${large ? 'gap-6 py-[30vh]' : 'gap-3 py-8'}`}>
        {lines.map((l, i) => {
          const state = !synced ? 'plain' : i === active ? 'on' : i < active ? 'past' : 'next'
          return (
            <p
              key={i}
              ref={(el) => { refs.current[i] = el }}
              onClick={() => synced && seek(l.time)}
              className={[
                'transition-all duration-300 font-bold',
                large ? 'text-4xl md:text-5xl' : 'text-lg',
                synced ? 'cursor-pointer' : '',
                state === 'on' ? 'text-white scale-105 origin-left' : '',
                state === 'past' ? 'text-white/30' : '',
                state === 'next' ? 'text-white/50' : '',
                state === 'plain' ? 'text-white/80 font-medium' : ''
              ].join(' ')}
            >
              {l.text || '♪'}
            </p>
          )
        })}
      </ol>
      <p className="text-[11px] text-muted">
        {synced ? 'Sincronizada' : 'Sin sincronizar'}
        {source ? ` · fuente: ${sourceLabel[source]}` : ''}
      </p>
    </div>
  )
}
