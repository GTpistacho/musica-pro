import { create } from 'zustand'
import { getEngine, type VocalMode } from '@/audio-engine/engine'
import { EQ_PRESETS, type PresetName } from '@/audio-engine/presets'

interface FxState {
  preset: PresetName
  bands: number[]
  spatial: boolean
  vocalMode: VocalMode
  vocalAmount: number
  setPreset: (p: Exclude<PresetName, 'Personalizado'>) => void
  setBand: (i: number, db: number) => void
  setSpatial: (on: boolean) => void
  setVocal: (mode: VocalMode, amount?: number) => void
}

export const useFx = create<FxState>((set, get) => ({
  preset: 'Plano',
  bands: [...EQ_PRESETS.Plano],
  spatial: false,
  vocalMode: 'off',
  vocalAmount: 0.8,

  setPreset: (p) => {
    const bands = [...EQ_PRESETS[p]]
    bands.forEach((g, i) => getEngine().setEqBand(i, g))
    set({ preset: p, bands })
  },
  setBand: (i, db) => {
    getEngine().setEqBand(i, db)
    const bands = [...get().bands]
    bands[i] = db
    set({ bands, preset: 'Personalizado' })
  },
  setSpatial: (on) => {
    getEngine().setSpatial(on)
    set({ spatial: on })
  },
  setVocal: (mode, amount) => {
    const a = amount ?? get().vocalAmount
    getEngine().setVocalMode(mode, a)
    set({ vocalMode: mode, vocalAmount: a })
  }
}))
