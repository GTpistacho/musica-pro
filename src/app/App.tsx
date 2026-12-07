import { Routes, Route } from 'react-router-dom'
import Sidebar from '@/components/Sidebar'
import MiniPlayer from '@/components/MiniPlayer'
import LibraryPage from '@/features/library/LibraryPage'
import PlaylistsPage from '@/features/playlists/PlaylistsPage'
import KaraokePage from '@/features/karaoke/KaraokePage'
import { useLyricsLoader } from '@/features/lyrics/useLyricsLoader'
import DownloadsPage from '@/features/downloads/DownloadsPage'
import HomePage from '@/features/home/HomePage'
import SearchPage from '@/features/search/SearchPage'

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
            <Route path="/search" element={<SearchPage />} />
          </Routes>
        </main>
      </div>
      <MiniPlayer />
    </div>
  )
}
