import { useState } from 'react'
import FoldersView from './FoldersView'
import PlaylistsView from './PlaylistsView'

const tabs = [
  { id: 'folders', text: 'Carpetas', hint: 'Mueven los archivos en tu disco' },
  { id: 'playlists', text: 'Playlists', hint: 'Listas virtuales: no mueven archivos' }
] as const

export default function PlaylistsPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('folders')
  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <h2 className="text-3xl font-bold mr-2">Carpetas y Playlists</h2>
        <div role="tablist" className="flex gap-1 bg-black rounded-full p-1">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} title={t.hint} onClick={() => setTab(t.id)}
              className={`px-4 py-1.5 rounded-full text-sm ${tab === t.id ? 'bg-accent text-black font-semibold' : 'text-muted hover:text-white'}`}>
              {t.text}
            </button>
          ))}
        </div>
      </div>
      {tab === 'folders' ? <FoldersView /> : <PlaylistsView />}
    </div>
  )
}
