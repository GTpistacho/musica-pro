import { useEffect, useState } from 'react'
import { ListMusic, Pencil, Trash2, Plus, ArrowUp, ArrowDown, X, Play } from 'lucide-react'
import { useLibrary } from '@/store/library'
import { usePlayer } from '@/store/player'
import TrackRow from '@/components/TrackRow'

export default function PlaylistsView() {
  const { tracks, folders, playlists, error, load, createPlaylist, renamePlaylist, deletePlaylist, removeFromPlaylist, reorderPlaylist } = useLibrary()
  const playTrack = usePlayer((s) => s.playTrack)
  const [selected, setSelected] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  useEffect(() => { void load() }, [load])

  const sel = playlists.find((p) => p.id === selected) ?? null
  const items = sel ? sel.trackIds.map((id) => tracks.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => !!t) : []

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    await createPlaylist(newName)
    setNewName('')
  }

  function move(index: number, dir: -1 | 1) {
    if (!sel) return
    const ids = [...sel.trackIds]
    const j = index + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[index], ids[j]] = [ids[j], ids[index]]
    void reorderPlaylist(sel.id, ids)
  }

  return (
    <div className="flex gap-6">
      <section className="w-64 shrink-0">
        <form onSubmit={create} className="flex gap-2 mb-4">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nueva playlist"
            aria-label="Nombre de la nueva playlist" className="flex-1 min-w-0 bg-black rounded px-3 py-2 text-sm" />
          <button aria-label="Crear playlist" className="bg-accent text-black rounded px-3"><Plus size={16} /></button>
        </form>
        {playlists.length === 0 && <p className="text-sm text-muted">Aún no hay playlists. Crea una y añade canciones desde cualquier lista con “+ Playlist”.</p>}
        <ul className="flex flex-col gap-1">
          {playlists.map((p) => (
            <li key={p.id} className="group flex items-center">
              {renaming === p.id ? (
                <form className="flex-1 flex gap-1" onSubmit={async (e) => {
                  e.preventDefault()
                  await renamePlaylist(p.id, renameValue)
                  setRenaming(null)
                }}>
                  <input autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)}
                    aria-label="Nuevo nombre" className="flex-1 min-w-0 bg-black rounded px-2 py-1 text-sm" />
                  <button className="text-accent text-xs">OK</button>
                </form>
              ) : (
                <>
                  <button onClick={() => setSelected(p.id)}
                    className={`flex-1 flex items-center gap-2 text-left px-3 py-2 rounded text-sm min-w-0 ${selected === p.id ? 'bg-hover' : 'text-muted hover:text-white'}`}>
                    <ListMusic size={16} /> <span className="truncate">{p.name}</span>
                    <span className="ml-auto text-xs">{p.trackIds.length}</span>
                  </button>
                  <button aria-label="Renombrar" onClick={() => { setRenaming(p.id); setRenameValue(p.name) }}
                    className="opacity-0 group-hover:opacity-100 px-1 text-muted hover:text-white"><Pencil size={14} /></button>
                  <button aria-label="Eliminar playlist"
                    onClick={() => {
                      if (window.confirm(`¿Eliminar la playlist "${p.name}"? Las canciones no se borran.`)) {
                        if (selected === p.id) setSelected(null)
                        void deletePlaylist(p.id)
                      }
                    }}
                    className="opacity-0 group-hover:opacity-100 px-1 text-muted hover:text-red-400"><Trash2 size={14} /></button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex-1 min-w-0">
        {error && <p className="mb-4 text-sm text-red-400" role="alert">{error}</p>}
        {!sel ? (
          <p className="text-muted">Selecciona una playlist.</p>
        ) : (
          <>
            <div className="flex items-center gap-3 mb-4">
              <h3 className="text-xl font-semibold flex-1 truncate">{sel.name}</h3>
              <button disabled={items.length === 0} onClick={() => playTrack(items[0], items)}
                className="flex items-center gap-2 bg-accent text-black font-semibold px-4 py-2 rounded-full disabled:opacity-40">
                <Play size={16} /> Reproducir
              </button>
            </div>
            {items.length === 0 ? (
              <p className="text-muted">Vacía. Añade canciones con el selector “+ Playlist” de cada fila.</p>
            ) : (
              <ul className="flex flex-col">
                {items.map((t, i) => (
                  <TrackRow key={t.id} track={t} list={items} folders={folders}
                    actions={
                      <div className="flex items-center gap-1 text-muted">
                        <button aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)} className="hover:text-white disabled:opacity-30"><ArrowUp size={15} /></button>
                        <button aria-label="Bajar" disabled={i === items.length - 1} onClick={() => move(i, 1)} className="hover:text-white disabled:opacity-30"><ArrowDown size={15} /></button>
                        <button aria-label="Quitar de la playlist" onClick={() => void removeFromPlaylist(sel.id, t.id)} className="hover:text-red-400"><X size={15} /></button>
                      </div>
                    } />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </div>
  )
}
