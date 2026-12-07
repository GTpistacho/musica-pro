import { useEffect } from 'react'
import { usePlayer } from '@/store/player'
import { useLyrics } from '@/store/lyrics'

/** Carga la letra cada vez que cambia la pista actual. Se monta una sola vez en App. */
export function useLyricsLoader(): void {
  const id = usePlayer((s) => s.current?.id ?? null)
  const load = useLyrics((s) => s.load)
  useEffect(() => {
    void load(id)
  }, [id, load])
}
