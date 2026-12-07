import { useState, type ReactNode } from 'react'
import { Play, Trash2, Pencil, Music2 } from 'lucide-react'
import type { Folder, Track } from '@shared/types'
import { usePlayer } from '@/store/player'
import { useLibrary } from '@/store/library'

export const fmtTime = (sec: number) =>
  sec > 0 ? `${Math.floor(sec / 60)}:${Math.floor(sec % 60).toString().padStart(2, '0')}` : '–'

export default function TrackRow({ track, list, folders, actions }: { track: Track; list: Track[]; folders: Folder[]; actions?: ReactNode }) {
  const { playTrack, current } = usePlayer()
  const { remove, update, move, playlists, addToPlaylist } = useLibrary()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(track.title)
  const [artist, setArtist] = useState(track.artist)
  const active = current?.id === track.id

  function save() {
    void update(track.id, { title, artist })
    setEditing(false)
  }

  return (
    <li className="group flex items-center gap-3 px-3 py-2 rounded-md hover:bg-hover">
      <div className="w-10 h-10 rounded bg-elevated overflow-hidden flex items-center justify-center shrink-0">
        {track.coverUrl ? (
          <img src={track.coverUrl} alt="" className="w-full h-full object-cover" />
        ) : (
          <Music2 size={18} className="text-muted" />
        )}
      </div>

      {editing ? (
        <div className="flex-1 flex gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Título"
            className="flex-1 bg-black rounded px-2 py-1 text-sm" />
          <input value={artist} onChange={(e) => setArtist(e.target.value)} aria-label="Artista"
            className="flex-1 bg-black rounded px-2 py-1 text-sm" />
          <button onClick={save} className="text-accent text-sm">Guardar</button>
          <button onClick={() => setEditing(false)} className="text-muted text-sm">Cancelar</button>
        </div>
      ) : (
        <button onClick={() => playTrack(track, list)} className="flex-1 min-w-0 text-left">
          <p className={`text-sm truncate ${active ? 'text-accent' : ''}`}>{track.title}</p>
          <p className="text-xs text-muted truncate">
            {track.artist}
            {track.album ? ` · ${track.album}` : ''}
          </p>
        </button>
      )}

      {playlists.length > 0 && (
        <select
          aria-label="Añadir a playlist"
          value=""
          onChange={(e) => e.target.value && void addToPlaylist(e.target.value, [track.id])}
          className="bg-black text-xs text-muted rounded px-1 py-1 max-w-32"
        >
          <option value="">+ Playlist</option>
          {playlists.map((p) => (
            <option key={p.id} value={p.id} disabled={p.trackIds.includes(track.id)}>{p.name}</option>
          ))}
        </select>
      )}
      <select
        aria-label="Mover a carpeta"
        value={track.folderId ?? ''}
        onChange={(e) => {
          const dest = e.target.value || null
          const name = dest ? folders.find((f) => f.id === dest)?.name : 'la raíz de la biblioteca'
          if (window.confirm(`Se moverá el archivo a "${name}" dentro de Música/Musica.Pro. ¿Continuar?`))
            void move(track.id, dest)
        }}
        className="bg-black text-xs text-muted rounded px-1 py-1 max-w-32"
      >
        <option value="">Sin carpeta</option>
        {folders.map((f) => (
          <option key={f.id} value={f.id}>{f.name}</option>
        ))}
      </select>

      <span className="text-xs text-muted w-10 text-right">{fmtTime(track.durationSec)}</span>
      <span className="text-[10px] text-muted uppercase w-10">{track.kind}</span>
      {actions}
      <div className="flex gap-2 opacity-0 group-hover:opacity-100 text-muted">
        <button aria-label="Reproducir" onClick={() => playTrack(track, list)} className="hover:text-white"><Play size={15} /></button>
        <button aria-label="Editar metadatos" onClick={() => setEditing(true)} className="hover:text-white"><Pencil size={15} /></button>
        <button
          aria-label="Quitar de la biblioteca"
          onClick={() => window.confirm(`¿Quitar "${track.title}" de la biblioteca? El archivo no se borra.`) && void remove(track.id)}
          className="hover:text-red-400"
        ><Trash2 size={15} /></button>
      </div>
    </li>
  )
}
