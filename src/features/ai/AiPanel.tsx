import { useEffect, useState } from 'react'
import { Sparkles, FolderTree, Lightbulb } from 'lucide-react'
import type { AiStatus, FolderSuggestion, Recommendation } from '@shared/types'
import { useLibrary } from '@/store/library'

const msg = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

export default function AiPanel() {
  const { tracks, load } = useLibrary()
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [keyInput, setKeyInput] = useState('')
  const [busy, setBusy] = useState<'org' | 'rec' | 'key' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<FolderSuggestion[] | null>(null)
  const [recs, setRecs] = useState<Recommendation[] | null>(null)

  useEffect(() => {
    void load()
    void window.api.ai.status().then(setStatus)
  }, [load])

  async function run<T>(kind: 'org' | 'rec' | 'key', fn: () => Promise<T>, ok: (v: T) => void) {
    setBusy(kind)
    setError(null)
    try {
      ok(await fn())
    } catch (e) {
      setError(msg(e))
    } finally {
      setBusy(null)
    }
  }

  async function apply(s: FolderSuggestion) {
    const names = s.trackIds.map((id) => tracks.find((t) => t.id === id)?.title ?? id)
    if (!window.confirm(`Se moverán ${names.length} archivos a la carpeta "${s.name}" (Música/Musica.Pro). ¿Continuar?`)) return
    try {
      await window.api.ai.apply(s.name, s.trackIds)
      setSuggestions((cur) => cur?.filter((x) => x !== s) ?? null)
      await load()
    } catch (e) {
      setError(msg(e))
    }
  }

  return (
    <section className="bg-elevated rounded-lg p-5">
      <h3 className="flex items-center gap-2 font-semibold mb-1"><Sparkles size={18} className="text-accent" /> Asistente IA (Gemini)</h3>
      <p className="text-[11px] text-muted mb-4">
        Al usarlo se envían a Google los títulos, artistas y álbumes de hasta 200 canciones de tu biblioteca. No se envían archivos ni rutas.
      </p>

      {status && !status.hasKey && (
        <form className="flex gap-2 mb-4" onSubmit={(e) => {
          e.preventDefault()
          void run('key', () => window.api.ai.saveKey(keyInput), (s) => { setStatus(s); setKeyInput('') })
        }}>
          <input type="password" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} autoComplete="off"
            placeholder="Clave de API de Gemini (o define GEMINI_API_KEY en .env)" aria-label="Clave de API de Gemini"
            className="flex-1 bg-black rounded px-3 py-2 text-sm" />
          <button disabled={!keyInput.trim() || busy === 'key'} className="bg-accent text-black font-semibold px-4 rounded-full disabled:opacity-40">Guardar</button>
        </form>
      )}
      {status?.hasKey && (
        <p className="text-xs text-muted mb-4">
          Clave configurada ({status.source === 'env' ? 'variable de entorno' : 'guardada cifrada'}) · modelo {status.model}
          {status.source === 'saved' && (
            <button className="ml-2 underline hover:text-white" onClick={() => void run('key', () => window.api.ai.saveKey(''), setStatus)}>Quitar</button>
          )}
        </p>
      )}

      <div className="flex gap-2 mb-4">
        <button disabled={!status?.hasKey || busy !== null || tracks.length < 3}
          onClick={() => void run('org', () => window.api.ai.organize(), setSuggestions)}
          className="flex items-center gap-2 bg-hover px-4 py-2 rounded-full text-sm disabled:opacity-40 hover:bg-white/20">
          <FolderTree size={16} /> {busy === 'org' ? 'Analizando…' : 'Sugerir carpetas'}
        </button>
        <button disabled={!status?.hasKey || busy !== null || tracks.length < 3}
          onClick={() => void run('rec', () => window.api.ai.recommend(), setRecs)}
          className="flex items-center gap-2 bg-hover px-4 py-2 rounded-full text-sm disabled:opacity-40 hover:bg-white/20">
          <Lightbulb size={16} /> {busy === 'rec' ? 'Pensando…' : 'Recomendaciones'}
        </button>
      </div>
      {tracks.length < 3 && <p className="text-xs text-muted mb-3">Añade al menos 3 canciones a tu biblioteca para usar el asistente.</p>}
      {error && <p className="text-sm text-red-400 mb-3" role="alert">{error}</p>}

      {suggestions && (
        <div className="mb-4">
          <h4 className="text-sm font-semibold mb-2">Organización sugerida</h4>
          {suggestions.length === 0 ? <p className="text-sm text-muted">Sin sugerencias aplicables.</p> : (
            <ul className="flex flex-col gap-2">
              {suggestions.map((s) => (
                <li key={s.name} className="bg-black rounded p-3 flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{s.name} <span className="text-muted font-normal">· {s.trackIds.length} canciones</span></p>
                    <p className="text-xs text-muted">{s.reason}</p>
                  </div>
                  <button onClick={() => void apply(s)} className="text-xs bg-accent text-black font-semibold px-3 py-1 rounded-full">Aplicar</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {recs && (
        <div>
          <h4 className="text-sm font-semibold mb-2">Para descubrir</h4>
          <ul className="flex flex-col gap-2">
            {recs.map((r, i) => (
              <li key={i} className="bg-black rounded p-3">
                <p className="text-sm font-medium">{r.title} <span className="text-muted font-normal">— {r.artist}</span></p>
                <p className="text-xs text-muted">{r.reason}</p>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted mt-2">Generado por IA: verifica que las canciones existan antes de buscarlas.</p>
        </div>
      )}
    </section>
  )
}
