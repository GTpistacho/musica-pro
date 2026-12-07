export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const

export type PresetName = 'Plano' | 'Pop' | 'Rock' | 'Bass Boost' | 'Vocal' | 'Personalizado'

export const EQ_PRESETS: Record<Exclude<PresetName, 'Personalizado'>, number[]> = {
  Plano: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  Pop: [-1, 1, 3, 4, 3, 0, -1, -1, 1, 2],
  Rock: [5, 4, 2, -1, -2, -1, 2, 4, 5, 5],
  'Bass Boost': [7, 6, 5, 3, 1, 0, 0, 0, 0, 0],
  Vocal: [-3, -2, -1, 2, 4, 4, 3, 1, 0, -1]
}
