import LyricsView from './LyricsView'
import { useLyrics } from '@/store/lyrics'
import { usePlayer } from '@/store/player'

export default function LyricsPanel() {
  const { importFile, load } = useLyrics()
  const id = usePlayer((s) => s.current?.id ?? null)
  return (
    <div className="absolute bottom-full right-4 mb-2 w-[420px] h-[60vh] bg-elevated border border-white/10 rounded-lg shadow-2xl z-20 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <h3 className="font-semibold">Letra</h3>
        <div className="flex gap-3 text-xs text-muted">
          <button disabled={!id} onClick={() => void importFile()} className="hover:text-white disabled:opacity-40">Importar .lrc</button>
          <button disabled={!id} onClick={() => void load(id, true)} className="hover:text-white disabled:opacity-40">Buscar de nuevo</button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4"><LyricsView /></div>
    </div>
  )
}
