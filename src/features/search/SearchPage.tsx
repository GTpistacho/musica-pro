import { useEffect, useMemo, useState } from 'react'
import { Search as SearchIcon, Globe, Download } from 'lucide-react'
import type { DownloadFormat, OnlineResult } from '@shared/types'
import { useLibrary } from '@/store/library'
import { useDownloads } from '@/store/downloads'
import TrackRow, { fmtTime } from '@/components/TrackRow'
import { matches } from './normalize'

const msg = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

const sameUrl = (a: string, b: string) => {
  try { return new URL(a).toString() === new URL(b).toString() } catch { return a === b }
}

export default function SearchPage() {
  const { tracks, folders, load } = useLibrary()
  const { jobs, tools, init, add } = useDownloads()
  const [query, setQuery] = useState('')
  const [online, setOnline] = useState<OnlineResult[] | null>(null)
  const [searchedFor, setSearchedFor] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void load()
    return init()
  }, [load, init])

  const local = useMemo(
    () => (query.trim() ? tracks.filter((t) => matches([t.title, t.artist, t.album ?? ''], query)) : []),
    [tracks, query]
  )

  async function searchOnline(e: React.FormEvent) {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    setLoading(true)
    setError(null)
    try {
      setOnline(await window.api.search.online(q))
      setSearchedFor(q)
    } catch (err) {
      setError(msg(err))
    } finally {
      setLoading(false)
    }
  }

  const download = (r: OnlineResult, format: DownloadFormat) =>
    add({ url: r.url, format, quality: '1080', folderId: null })

  const statusOf = (r: OnlineResult) => jobs.filter((j) => sameUrl(j.url, r.url)).at(-1)

  return (
    <div className="max-w-4xl">
      <h2 className="text-3xl font-bold mb-6">Buscador</h2>

      <form onSubmit={searchOnline} className="flex gap-2 mb-2">
        <div className="relative flex-1">
          <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Canción, artista o álbum…" aria-label="Buscar"
            className="w-full bg-elevated rounded-full pl-10 pr-4 py-3 text-sm" />
        </div>
        <button disabled={!query.trim() || loading || !tools?.ytdlp.installed}
          title={tools && !tools.ytdlp.installed ? 'Instala yt-dlp en la página Descargas' : undefined}
          className="flex items-center gap-2 bg-accent text-black font-semibold px-5 rounded-full disabled:opacity-40">
          <Globe size={16} /> {loading ? 'Buscando…' : 'Buscar en línea'}
        </button>
      </form>
      <p className="text-[11px] text-muted mb-6">
        La biblioteca se filtra mientras escribes. La búsqueda en línea se envía solo al pulsar el botón o Enter.
        {tools && !tools.ytdlp.installed && ' Para buscar en línea instala yt-dlp en la página Descargas.'}
      </p>

      {query.trim() && (
        <section className="mb-8">
          <h3 className="font-semibold mb-2">En tu biblioteca {local.length > 0 && <span className="text-muted font-normal">({local.length})</span>}</h3>
          {local.length === 0 ? (
            <p className="text-sm text-muted">Nada coincide en tu biblioteca.</p>
          ) : (
            <ul className="flex flex-col">
              {local.map((t) => <TrackRow key={t.id} track={t} list={local} folders={folders} />)}
            </ul>
          )}
        </section>
      )}

      {error && <p className="text-sm text-red-400 mb-4" role="alert">{error}</p>}

      {online && (
        <section>
          <h3 className="font-semibold mb-2">En línea: “{searchedFor}”</h3>
          {online.length === 0 ? (
            <p className="text-sm text-muted">Sin resultados.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {online.map((r) => {
                const job = statusOf(r)
                const busy = job?.status === 'queued' || job?.status === 'running'
                return (
                  <li key={r.url} className="flex items-center gap-3 p-2 rounded-md hover:bg-hover">
                    <div className="w-24 aspect-video bg-elevated rounded overflow-hidden shrink-0">
                      {r.thumbnail && <img src={r.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm truncate">{r.title}</p>
                      <p className="text-xs text-muted truncate">{r.channel}{r.durationSec ? ` · ${fmtTime(r.durationSec)}` : ''}</p>
                      {job && (
                        <p className={`text-[11px] ${job.status === 'error' ? 'text-red-400' : 'text-accent'}`}>
                          {busy ? `Descargando… ${job.progress.toFixed(0)}%` : job.status === 'done' ? 'Añadida a tu biblioteca' : job.status === 'error' ? job.error : ''}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      {(['mp3', 'flac', 'mp4'] as const).map((f) => (
                        <button key={f} disabled={busy} onClick={() => void download(r, f)}
                          aria-label={`Descargar ${f.toUpperCase()}`}
                          className="flex items-center gap-1 text-xs bg-black px-2.5 py-1.5 rounded-full text-muted hover:text-white disabled:opacity-40">
                          <Download size={12} /> {f.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="text-[11px] text-muted mt-3">
            Descarga solo contenido que tengas derecho a descargar. Los videos MP4 desde aquí se piden a 1080p; para 4K usa la página Descargas.
          </p>
        </section>
      )}
    </div>
  )
}
