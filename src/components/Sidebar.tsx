import { NavLink } from 'react-router-dom'
import UpdateBadge from './UpdateBadge'
import { Home, Library, Download, ListMusic, Mic2, Search } from 'lucide-react'

const items = [
  { to: '/', label: 'Inicio', icon: Home },
  { to: '/search', label: 'Buscador', icon: Search },
  { to: '/library', label: 'Biblioteca Local', icon: Library },
  { to: '/downloads', label: 'Descargas', icon: Download },
  { to: '/playlists', label: 'Carpetas / Playlists', icon: ListMusic },
  { to: '/karaoke', label: 'Karaoke', icon: Mic2 }
]

export default function Sidebar() {
  return (
    <aside className="w-64 shrink-0 bg-panel rounded-lg m-2 mr-0 p-4 flex flex-col gap-1">
      <h1 className="text-xl font-bold mb-4 px-2">
        Musica<span className="text-accent">.Pro</span>
      </h1>
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              isActive ? 'bg-hover text-white' : 'text-muted hover:text-white'
            }`
          }
        >
          <Icon size={20} />
          {label}
        </NavLink>
      ))}
      <UpdateBadge />
    </aside>
  )
}
