import { useEffect, useRef } from 'react'
import { getEngine } from '@/audio-engine/engine'
import { usePlayer } from '@/store/player'

// Muestra el elemento <video> del motor cuando la pista actual es video.
export default function VideoSurface() {
  const ref = useRef<HTMLDivElement>(null)
  const kind = usePlayer((s) => s.current?.kind)

  useEffect(() => {
    const el = getEngine().media
    const host = ref.current
    if (kind !== 'video' || !host) return
    el.className = 'w-full h-full object-contain bg-black'
    host.appendChild(el)
    return () => {
      el.remove()
    }
  }, [kind])

  if (kind !== 'video') return null
  return (
    <div
      ref={ref}
      className="absolute bottom-full left-4 mb-2 w-96 aspect-video bg-black rounded-lg overflow-hidden border border-white/10 shadow-2xl z-10"
    />
  )
}
