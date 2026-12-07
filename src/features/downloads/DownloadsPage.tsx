import { useEffect, useState } from 'react'
import { Download, X, CheckCircle2, AlertCircle } from 'lucide-react'
import type { DownloadFormat, VideoQuality } from '@shared/types'
import { useDownloads } from '@/store/downloads'
import { useLibrary } from '@/store/library'

const formats: { id: DownloadFormat; text: string }[] = [
  { id: 'mp3', text: 'MP3 320 kbps' },
  { id: 'flac', text: 'FLAC' },
  { id: 'mp4', text: 'Video MP4' }
]
const qualities: { id: VideoQuality; text: string }[] = [
  { id: '2160', text: '4K (2160p)' },
  { id: '1440', text: '1440p' },
  { id: '1080', text: '1080p' },
  { id: '720', text: '720p' }
]

export default function DownloadsPage() {
  const { jobs, tools, installing, error, init, add, cancel, clearFinished, install } = useDownloads()
  const { folders, load } = useLibrary()
  const [url, setUrl] = useState('')
  const [format, setFormat] = useState<DownloadFormat>('mp3')
  const [quality, setQuality] = useState<VideoQuality>('1080')
  const [folderId, setFolderId] = useState('')

  useEffect(() => {
    void load()
    return init()
  }, [init, load])

  const ready = tools?.ytdlp.installed && tools.ffmpeg.available

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!url.trim()) return
    if (await add({ url, format, quality, folderId: folderId || null })) setUrl('')
  }

  return (
    <div className="max-w-3xl">
      <h2 className="text-3xl font-bold mb-6">Descargas</h2>

      {tools && !ready && (
        <div className="bg-elevated border border-white/10 rounded-lg p-4 mb-6">
          {!tools.ffmpeg.available && <p className="text-sm text-red-400 mb-2">ffmpeg no está disponible en esta instalación.</p>}
          {!tools.ytdlp.installed && (
            <>
              <p className="text-sm mb-3">
                Falta <b>yt-dlp</b>, el programa que realiza las descargas. Se descargará de su repositorio oficial en GitHub
                (se verifica su checksum SHA-256) y se guarda solo para esta app.
              </p>
              <button onClick={() => void install()} disabled={installing}
                className="bg-accent text-black font-semibold px-4 py-2 rounded-full disabled:opacity-50">
                {installing ? 'Instalando…' : 'Instalar yt-dlp'}
              </button>
            </>
          )}
        </div>
      )}

      <form onSubmit={submit} className="bg-elevated rounded-lg p-4 mb-2 flex flex-col gap-3">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Pega aquí el enlace…"
          aria-label="Enlace a descargar" className="bg-black rounded px-3 py-2 text-sm" />
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex gap-1 bg-black rounded-full p-1">
            {formats.map((f) => (
              <button type="button" key={f.id} onClick={() => setFormat(f.id)}
                className={`px-3 py-1 rounded-full text-xs ${format === f.id ? 'bg-accent text-black' : 'text-muted hover:text-white'}`}>
                {f.text}
              </button>
            ))}
          </div>
          {format === 'mp4' && (
            <select aria-label="Calidad de video" value={quality} onChange={(e) => setQuality(e.target.value as VideoQuality)}
              className="bg-black text-sm rounded px-2 py-1">
              {qualities.map((q) => <option key={q.id} value={q.id}>{q.text}</option>)}
            </select>
          )}
          <select aria-label="Carpeta de destino" value={folderId} onChange={(e) => setFolderId(e.target.value)}
            className="bg-black text-sm rounded px-2 py-1">
            <option value="">Descargas (por defecto)</option>
            {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <button disabled={!ready || !url.trim()}
            className="ml-auto flex items-center gap-2 bg-accent text-black font-semibold px-4 py-2 rounded-full disabled:opacity-40">
            <Download size={16} /> Descargar
          </button>
        </div>
        {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      </form>
      <p className="text-[11px] text-muted mb-6">
        Descarga solo contenido que tengas derecho a descargar. La calidad real depende de la fuente: convertir una fuente con
        pérdida a FLAC o MP3 320 no la mejora. El 4K solo se obtiene si la fuente lo ofrece.
      </p>

      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold">Cola</h3>
        {jobs.some((j) => j.status !== 'queued' && j.status !== 'running') && (
          <button onClick={() => void clearFinished()} className="text-xs text-muted hover:text-white">Limpiar terminadas</button>
        )}
      </div>
      {jobs.length === 0 ? (
        <p className="text-muted text-sm">No hay descargas.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {[...jobs].reverse().map((j) => (
            <li key={j.id} className="bg-elevated rounded-lg p-3">
              <div className="flex items-center gap-3">
                {j.status === 'done' && <CheckCircle2 size={18} className="text-accent shrink-0" />}
                {(j.status === 'error') && <AlertCircle size={18} className="text-red-400 shrink-0" />}
                <p className="flex-1 truncate text-sm">{j.title}</p>
                <span className="text-[10px] uppercase text-muted">{j.format}</span>
                {(j.status === 'queued' || j.status === 'running') && (
                  <button aria-label="Cancelar" onClick={() => void cancel(j.id)} className="text-muted hover:text-white"><X size={16} /></button>
                )}
              </div>
              {j.status === 'running' && (
                <div className="mt-2">
                  <div className="h-1.5 bg-black rounded overflow-hidden">
                    <div className="h-full bg-accent transition-all" style={{ width: `${j.progress}%` }} />
                  </div>
                  <p className="text-[11px] text-muted mt-1">{j.progress.toFixed(0)}% {j.speed && `· ${j.speed}`} {j.eta && `· ${j.eta} restante`}</p>
                </div>
              )}
              {j.status === 'queued' && <p className="text-[11px] text-muted mt-1">En cola…</p>}
              {j.status === 'canceled' && <p className="text-[11px] text-muted mt-1">Cancelada</p>}
              {j.status === 'done' && <p className="text-[11px] text-muted mt-1">Añadida a tu biblioteca</p>}
              {j.status === 'error' && <p className="text-[11px] text-red-400 mt-1 break-words">{j.error}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
