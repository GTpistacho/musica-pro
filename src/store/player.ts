import { create } from 'zustand'
import type { Track } from '@shared/types'
import { getEngine } from '@/audio-engine/engine'

interface PlayerState {
  current: Track | null
  queue: Track[]
  isPlaying: boolean
  position: number
  duration: number
  volume: number
  playTrack: (track: Track, queue?: Track[]) => void
  togglePlay: () => void
  next: () => void
  prev: () => void
  seek: (sec: number) => void
  setVolume: (v: number) => void
}

let wired = false
function engine() {
  const e = getEngine()
  if (!wired) {
    wired = true
    e.on('time', (position, duration) => usePlayer.setState({ position, duration }))
    e.on('state', (isPlaying) => usePlayer.setState({ isPlaying }))
    e.on('ended', () => usePlayer.getState().next())
    e.setVolume(usePlayer.getState().volume)
  }
  return e
}

export const usePlayer = create<PlayerState>((set, get) => ({
  current: null,
  queue: [],
  isPlaying: false,
  position: 0,
  duration: 0,
  volume: 0.8,

  playTrack: (track, queue) => {
    const e = engine()
    set({ current: track, queue: queue ?? get().queue, position: 0, duration: 0 })
    e.load(track.src)
    e.play().catch((err) => console.error('No se pudo reproducir', err))
  },
  togglePlay: () => {
    const { current, isPlaying } = get()
    if (!current) return
    const e = engine()
    if (isPlaying) e.pause()
    else e.play().catch(console.error)
  },
  next: () => {
    const { queue, current, playTrack } = get()
    const i = queue.findIndex((t) => t.id === current?.id)
    if (i >= 0 && i < queue.length - 1) playTrack(queue[i + 1])
    else set({ isPlaying: false })
  },
  prev: () => {
    const { queue, current, position, playTrack, seek } = get()
    const i = queue.findIndex((t) => t.id === current?.id)
    if (position > 3 || i <= 0) seek(0)
    else playTrack(queue[i - 1])
  },
  seek: (sec) => {
    engine().seek(sec)
    set({ position: sec })
  },
  setVolume: (v) => {
    engine().setVolume(v)
    set({ volume: v })
  }
}))
