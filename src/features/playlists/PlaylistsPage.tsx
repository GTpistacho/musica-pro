import { useEffect, useState } from 'react'
import { Folder as FolderIcon, Pencil, Trash2, Plus } from 'lucide-react'
import { useLibrary } from '@/store/library'
import TrackRow from '@/components/TrackRow'

export default function PlaylistsPage() {
  const { tracks, folders, error, load, createFolder, renameFolder, deleteFolder } = useLibrary()
  const [selected, setSelected] = useState<string | 'none'>('none')
  const [newName, setNewName] = useState('')
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  useEffect(() => { void load() }, [load])

  const visible = tracks.filter((t) => (selected === 'none' ? t.folderId === null : t.folderId === selected))
  const sel = folders.find((f) => f.id === selected)

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    await createFolder(newName)
    setNewName('')
  }

  return (
    <div className="flex gap-6 h-full">
      <section className="w-64 shrink-0">
        <h2 className="text-3xl font-bold mb-4">Carpetas</h2>
        <form onSubmit={create} className="flex gap-2 mb-4">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nueva carpeta"
            aria-label="Nombre de la nueva carpeta" className="flex-1 min-w-0 bg-black rounded px-3 py-2 text-sm" />
          <button aria-label="Crear carpeta" className="bg-accent text-black rounded px-3"><Plus size={16} /></button>
        </form>
        <ul className="flex flex-col gap-1">
          <li>
            <button onClick={() => setSelected('none')}
              className={`w-full text-left px-3 py-2 rounded text-sm ${selected === 'none' ? 'bg-hover' : 'text-muted hover:text-white'}`}>
              Sin carpeta
            </button>
          </li>
          {folders.map((f) => (
            <li key={f.id} className="group flex items-center">
              {renaming === f.id ? (
                <form className="flex-1 flex gap-1" onSubmit={async (e) => {
                  e.preventDefault()
                  await renameFolder(f.id, renameValue)
                  setRenaming(null)
                }}>
                  <input autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)}
                    aria-label="Nuevo nombre" className="flex-1 min-w-0 bg-black rounded px-2 py-1 text-sm" />
                  <button className="text-accent text-xs">OK</button>
                </form>
              ) : (
                <>
                  <button onClick={() => setSelected(f.id)}
                    className={`flex-1 flex items-center gap-2 text-left px-3 py-2 rounded text-sm min-w-0 ${selected === f.id ? 'bg-hover' : 'text-muted hover:text-white'}`}>
                    <FolderIcon size={16} /> <span className="truncate">{f.name}</span>
                    <span className="ml-auto text-xs">{f.trackCount}</span>
                  </button>
                  <button aria-label="Renombrar" onClick={() => { setRenaming(f.id); setRenameValue(f.name) }}
                    className="opacity-0 group-hover:opacity-100 px-1 text-muted hover:text-white"><Pencil size={14} /></button>
                  <button aria-label="Eliminar carpeta"
                    onClick={() => window.confirm(`¿Eliminar la carpeta "${f.name}"?`) && void deleteFolder(f.id)}
                    className="opacity-0 group-hover:opacity-100 px-1 text-muted hover:text-red-400"><Trash2 size={14} /></button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex-1 min-w-0">
        <h3 className="text-xl font-semibold mb-4">{sel ? sel.name : 'Sin carpeta'}</h3>
        {error && <p className="mb-4 text-sm text-red-400" role="alert">{error}</p>}
        {visible.length === 0 ? (
          <p className="text-muted">No hay archivos aquí. Usa el selector de cada canción para moverla a una carpeta.</p>
        ) : (
          <ul className="flex flex-col">
            {visible.map((t) => <TrackRow key={t.id} track={t} list={visible} folders={folders} />)}
          </ul>
        )}
      </section>
    </div>
  )
}
