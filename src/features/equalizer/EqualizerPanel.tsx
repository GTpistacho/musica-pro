import { useFx } from '@/store/fx'
import { EQ_FREQUENCIES, EQ_PRESETS, type PresetName } from '@/audio-engine/presets'
import type { VocalMode } from '@/audio-engine/engine'

const label = (f: number) => (f >= 1000 ? `${f / 1000}k` : `${f}`)
const modes: { id: VocalMode; text: string }[] = [
  { id: 'off', text: 'Normal' },
  { id: 'reduce', text: 'Reducir voz' },
  { id: 'instrumental', text: 'Instrumental' }
]

export default function EqualizerPanel() {
  const fx = useFx()
  const presets = Object.keys(EQ_PRESETS) as Exclude<PresetName, 'Personalizado'>[]

  return (
    <div className="absolute bottom-full right-4 mb-2 w-[560px] bg-elevated border border-white/10 rounded-lg p-4 shadow-2xl z-20">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold">Ecualizador</h3>
        <span className="text-xs text-muted">Preset: {fx.preset}</span>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {presets.map((p) => (
          <button
            key={p}
            onClick={() => fx.setPreset(p)}
            className={`px-3 py-1 rounded-full text-xs ${
              fx.preset === p ? 'bg-accent text-black' : 'bg-hover text-muted hover:text-white'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex justify-between gap-1 mb-4">
        {EQ_FREQUENCIES.map((f, i) => (
          <div key={f} className="flex flex-col items-center gap-2 w-10">
            <span className="text-[10px] text-muted">{fx.bands[i] > 0 ? '+' : ''}{fx.bands[i]}</span>
            <input
              type="range"
              aria-label={`Banda ${f} Hz`}
              min={-12}
              max={12}
              step={1}
              value={fx.bands[i]}
              onChange={(e) => fx.setBand(i, Number(e.target.value))}
              className="h-24"
              style={{ writingMode: 'vertical-lr', direction: 'rtl', width: 20 }}
            />
            <span className="text-[10px] text-muted">{label(f)}</span>
          </div>
        ))}
      </div>

      <div className="border-t border-white/10 pt-3 flex flex-col gap-3">
        <label className="flex items-center justify-between text-sm">
          <span>Audio espacial 360°</span>
          <input type="checkbox" checked={fx.spatial} onChange={(e) => fx.setSpatial(e.target.checked)} />
        </label>
        <div>
          <p className="text-sm mb-2">Voz (karaoke)</p>
          <div className="flex gap-2">
            {modes.map((m) => (
              <button
                key={m.id}
                onClick={() => fx.setVocal(m.id)}
                className={`px-3 py-1 rounded-full text-xs ${
                  fx.vocalMode === m.id ? 'bg-accent text-black' : 'bg-hover text-muted hover:text-white'
                }`}
              >
                {m.text}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted mt-2">
            Funciona mejor con voces centradas en mezclas estéreo; puede afectar bajos y percusión central.
          </p>
        </div>
      </div>
    </div>
  )
}
