import { useRef, useState, useEffect } from 'react'
import { Maximize2, Minimize2, Play, Pause } from 'lucide-react'
import LyricsView from '@/features/lyrics/LyricsView'
import { usePlayer } from '@/store/player'
import { useFx } from '@/store/fx'
import { useLyrics } from '@/store/lyrics'
import type { VocalMode } from '@/audio-engine/engine'

const modes: { id: VocalMode; text: string }[] = [
  { id: 'off', text: 'Con voz' },
  { id: 'reduce', text: 'Reducir voz' },
  { id: 'instrumental', text: 'Instrumental' }
]

export default function KaraokePage() {
  const root = useRef<HTMLDivElement>(null)
  const [full, setFull] = useState(false)
  const { current, isPlaying, togglePlay } = usePlayer()
  const { vocalMode, vocalAmount, setVocal } = useFx()
  const { importFile } = useLyrics()

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFull = () => (full ? document.exitFullscreen() : root.current?.requestFullscreen())

  return (
    <div ref={root} className="h-full flex flex-col bg-panel -m-8 p-8">
      <header className="flex items-center justify-between gap-4 flex-wrap mb-2">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold truncate">{current?.title ?? 'Karaoke'}</h2>
          <p className="text-sm text-muted truncate">{current?.artist ?? 'Elige una canción en tu biblioteca'}</p>
        </div>
        <div className="flex items-center gap-3">
          <button aria-label={isPlaying ? 'Pausar' : 'Reproducir'} onClick={togglePlay} disabled={!current}
            className="bg-white text-black rounded-full w-9 h-9 flex items-center justify-center disabled:opacity-40">
            {isPlaying ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
          </button>
          <div className="flex gap-1 bg-black rounded-full p-1">
            {modes.map((m) => (
              <button key={m.id} onClick={() => setVocal(m.id)}
                className={`px-3 py-1 rounded-full text-xs ${vocalMode === m.id ? 'bg-accent text-black' : 'text-muted hover:text-white'}`}>
                {m.text}
              </button>
            ))}
          </div>
          {vocalMode === 'reduce' && (
            <input type="range" aria-label="Intensidad de reducción de voz" min={0.2} max={1} step={0.05}
              value={vocalAmount} onChange={(e) => setVocal('reduce', Number(e.target.value))} className="w-24" />
          )}
          <button onClick={() => void importFile()} disabled={!current} className="text-xs text-muted hover:text-white disabled:opacity-40">
            Importar .lrc
          </button>
          <button aria-label="Pantalla completa" onClick={toggleFull} className="text-muted hover:text-white">
            {full ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
          </button>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto"><LyricsView large /></div>
    </div>
  )
}
