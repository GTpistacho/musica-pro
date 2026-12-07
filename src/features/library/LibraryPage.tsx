import { useEffect } from 'react'
import { FilePlus2, FolderPlus } from 'lucide-react'
import { useLibrary } from '@/store/library'
import TrackRow from '@/components/TrackRow'

export default function LibraryPage() {
  const { tracks, folders, loaded, error, load, addFiles, addDirectory } = useLibrary()
  useEffect(() => { void load() }, [load])

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-3xl font-bold">Biblioteca Local</h2>
        <div className="flex gap-2">
          <button onClick={() => void addDirectory()}
            className="flex items-center gap-2 bg-hover font-semibold px-4 py-2 rounded-full hover:bg-white/20">
            <FolderPlus size={18} /> Añadir carpeta
          </button>
          <button onClick={() => void addFiles()}
            className="flex items-center gap-2 bg-accent text-black font-semibold px-4 py-2 rounded-full hover:scale-105 transition">
            <FilePlus2 size={18} /> Añadir archivos
          </button>
        </div>
      </div>
      {error && <p className="mb-4 text-sm text-red-400" role="alert">{error}</p>}
      {loaded && tracks.length === 0 ? (
        <p className="text-muted">Añade archivos o una carpeta con MP3, FLAC, WAV, MP4… Se guardan los metadatos y la carátula.</p>
      ) : (
        <ul className="flex flex-col">
          {tracks.map((t) => (
            <TrackRow key={t.id} track={t} list={tracks} folders={folders} />
          ))}
        </ul>
      )}
    </div>
  )
}
