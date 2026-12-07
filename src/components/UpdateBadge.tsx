import { useEffect, useState } from 'react'
import type { UpdateState } from '@shared/types'

export default function UpdateBadge() {
  const [s, setS] = useState<UpdateState | null>(null)
  useEffect(() => {
    void window.api.update.get().then(setS)
    return window.api.update.onState(setS)
  }, [])
  if (!s) return null

  let text = `v${s.version}`
  if (s.status === 'checking') text += ' · buscando actualizaciones…'
  if (s.status === 'none') text += ' · al día'
  if (s.status === 'available') text += ` · descargando v${s.next}`
  if (s.status === 'downloading') text += ` · descargando v${s.next} (${Math.round(s.percent)}%)`
  if (s.status === 'error') text += ' · no se pudo buscar actualizaciones'

  return (
    <div className="mt-auto px-2 pt-4 text-[11px] text-muted">
      <p title={s.status === 'error' ? s.message : undefined}>{text}</p>
      {s.status === 'ready' && (
        <button onClick={() => void window.api.update.install()}
          className="mt-2 w-full bg-accent text-black font-semibold rounded-full py-1.5 text-xs">
          Reiniciar para instalar v{s.next}
        </button>
      )}
      {(s.status === 'none' || s.status === 'error') && (
        <button onClick={() => void window.api.update.check()} className="underline hover:text-white mt-1">Buscar ahora</button>
      )}
    </div>
  )
}
