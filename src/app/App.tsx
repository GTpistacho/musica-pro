import { Routes, Route } from 'react-router-dom'
import Sidebar from '@/components/Sidebar'
import MiniPlayer from '@/components/MiniPlayer'
import LibraryPage from '@/features/library/LibraryPage'
import PlaylistsPage from '@/features/playlists/PlaylistsPage'
import KaraokePage from '@/features/karaoke/KaraokePage'
import { useLyricsLoader } from '@/features/lyrics/useLyricsLoader'
import DownloadsPage from '@/features/downloads/DownloadsPage'
import HomePage from '@/features/home/HomePage'
import PagePlaceholder from '@/components/PagePlaceholder'

const pages = [
  { path: '/', title: 'Inicio', desc: 'Recomendaciones y actividad reciente.' },
  { path: '/search', title: 'Buscador', desc: 'Busca canciones, artistas y letras.' },
  { path: '/library', title: 'Biblioteca Local', desc: 'Tu música y videos guardados en el equipo.' },
  { path: '/downloads', title: 'Descargas', desc: 'Descarga audio (MP3 320 / FLAC) y video MP4 desde enlaces.' },
  { path: '/playlists', title: 'Carpetas / Playlists', desc: 'Organiza tu contenido en carpetas personalizadas.' },
  { path: '/karaoke', title: 'Karaoke', desc: 'Letras sincronizadas a pantalla completa y modo instrumental.' }
]

export default function App() {
  useLyricsLoader()
  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 flex min-h-0">
        <Sidebar />
        <main className="flex-1 m-2 bg-panel rounded-lg p-8 overflow-y-auto">
          <Routes>
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/playlists" element={<PlaylistsPage />} />
            <Route path="/karaoke" element={<KaraokePage />} />
            <Route path="/downloads" element={<DownloadsPage />} />
            <Route path="/" element={<HomePage />} />
            {pages.filter((p) => p.path !== '/library' && p.path !== '/playlists' && p.path !== '/karaoke' && p.path !== '/downloads' && p.path !== '/').map((p) => (
              <Route
                key={p.path}
                path={p.path}
                element={<PagePlaceholder title={p.title} description={p.desc} />}
              />
            ))}
          </Routes>
        </main>
      </div>
      <MiniPlayer />
    </div>
  )
}
