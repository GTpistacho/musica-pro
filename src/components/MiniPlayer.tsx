import { useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, Volume2, SlidersHorizontal, MicVocal } from 'lucide-react'
import { usePlayer } from '@/store/player'
import EqualizerPanel from '@/features/equalizer/EqualizerPanel'
import LyricsPanel from '@/features/lyrics/LyricsPanel'
import VideoSurface from '@/features/player/VideoSurface'

function fmt(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function MiniPlayer() {
  const { current, isPlaying, position, duration, volume, togglePlay, next, prev, seek, setVolume } = usePlayer()
  const [panel, setPanel] = useState<'eq' | 'lyrics' | null>(null)

  return (
    <footer className="relative h-24 shrink-0 px-4 grid grid-cols-3 items-center bg-black border-t border-white/5">
      {panel === 'eq' && <EqualizerPanel />}
      {panel === 'lyrics' && <LyricsPanel />}
      <VideoSurface />
      <div className="min-w-0">
        {current ? (
          <>
            <p className="text-sm font-medium truncate">{current.title}</p>
            <p className="text-xs text-muted truncate">{current.artist}</p>
          </>
        ) : (
          <p className="text-sm text-muted">Nada en reproducción</p>
        )}
      </div>

      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-4">
          <button aria-label="Anterior" onClick={prev} className="text-muted hover:text-white">
            <SkipBack size={20} />
          </button>
          <button
            aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            onClick={togglePlay}
            className="bg-white text-black rounded-full w-9 h-9 flex items-center justify-center hover:scale-105 transition"
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
          </button>
          <button aria-label="Siguiente" onClick={next} className="text-muted hover:text-white">
            <SkipForward size={20} />
          </button>
        </div>
        <div className="flex items-center gap-2 w-full max-w-lg text-xs text-muted">
          <span className="w-9 text-right">{fmt(position)}</span>
          <input
            type="range"
            aria-label="Progreso"
            min={0}
            max={duration || 1}
            step={0.1}
            value={position}
            onChange={(e) => seek(Number(e.target.value))}
            className="flex-1"
          />
          <span className="w-9">{fmt(duration)}</span>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 text-muted">
        <button
          aria-label="Letras"
          onClick={() => setPanel(panel === 'lyrics' ? null : 'lyrics')}
          className={panel === 'lyrics' ? 'text-accent' : 'hover:text-white'}
        >
          <MicVocal size={18} />
        </button>
        <button
          aria-label="Ecualizador"
          onClick={() => setPanel(panel === 'eq' ? null : 'eq')}
          className={panel === 'eq' ? 'text-accent' : 'hover:text-white'}
        >
          <SlidersHorizontal size={18} />
        </button>
        <Volume2 size={18} />
        <input
          type="range"
          aria-label="Volumen"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="w-24"
        />
      </div>
    </footer>
  )
}
