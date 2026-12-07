import { EQ_FREQUENCIES } from './presets'

export type VocalMode = 'off' | 'reduce' | 'instrumental'

interface Events {
  time: (position: number, duration: number) => void
  state: (playing: boolean) => void
  ended: () => void
}

/**
 * Grafo:
 *  media -> [dry | vocalRemover] -> EQ(10 bandas) -> [dry | espacial 360°] -> master -> salida
 * Se usa un <video> como elemento único para poder reproducir audio y video (hasta 4K).
 */
export class AudioEngine {
  readonly media: HTMLVideoElement
  private ctx: AudioContext
  private eq: BiquadFilterNode[]
  private master: GainNode

  // Vocal remover (cancelación del canal central: L-R)
  private vocalDry: GainNode
  private vocalWet: GainNode
  private vocalMix: GainNode

  // Audio espacial
  private spatialDry: GainNode
  private spatialWet: GainNode
  private panner: PannerNode
  private spatialIn: GainNode
  private orbitTimer: number | null = null
  private orbitAngle = 0

  // Stems de IA: el elemento principal reproduce el acompañamiento y este, la voz.
  private vocalsEl: HTMLAudioElement
  private vocalsGain: GainNode
  private stemsActive = false
  private stemToken = 0
  private originalSrc = ''

  private listeners: Partial<Events> = {}

  constructor() {
    this.media = document.createElement('video')
    this.media.crossOrigin = 'anonymous'
    this.media.preload = 'auto'
    this.media.playsInline = true

    this.ctx = new AudioContext({ latencyHint: 'playback' })
    const source = this.ctx.createMediaElementSource(this.media)

    // --- Vocal remover ---
    this.vocalDry = this.ctx.createGain()
    this.vocalWet = this.ctx.createGain()
    this.vocalWet.gain.value = 0
    this.vocalMix = this.ctx.createGain()
    const split = this.ctx.createChannelSplitter(2)
    const merge = this.ctx.createChannelMerger(2)
    const lMinusR = this.ctx.createGain() // L - R en canal izquierdo
    const rMinusL = this.ctx.createGain() // R - L en canal derecho
    const invL = this.ctx.createGain()
    invL.gain.value = -1
    const invR = this.ctx.createGain()
    invR.gain.value = -1
    source.connect(this.vocalDry).connect(this.vocalMix)
    source.connect(split)
    split.connect(lMinusR, 0)
    split.connect(invR, 1)
    invR.connect(lMinusR)
    split.connect(rMinusL, 1)
    split.connect(invL, 0)
    invL.connect(rMinusL)
    lMinusR.connect(merge, 0, 0)
    rMinusL.connect(merge, 0, 1)
    merge.connect(this.vocalWet).connect(this.vocalMix)

    // --- Stem de voz (IA) ---
    this.vocalsEl = new Audio()
    this.vocalsEl.crossOrigin = 'anonymous'
    this.vocalsEl.preload = 'auto'
    this.vocalsGain = this.ctx.createGain()
    this.vocalsGain.gain.value = 0
    this.ctx.createMediaElementSource(this.vocalsEl).connect(this.vocalsGain).connect(this.vocalMix)

    // --- Ecualizador ---
    this.eq = EQ_FREQUENCIES.map((f, i) => {
      const b = this.ctx.createBiquadFilter()
      b.type = i === 0 ? 'lowshelf' : i === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking'
      b.frequency.value = f
      b.Q.value = 1.1
      b.gain.value = 0
      return b
    })
    let node: AudioNode = this.vocalMix
    for (const b of this.eq) {
      node.connect(b)
      node = b
    }

    // --- Espacial 360° ---
    this.master = this.ctx.createGain()
    this.spatialDry = this.ctx.createGain()
    this.spatialWet = this.ctx.createGain()
    this.spatialWet.gain.value = 0
    this.spatialIn = this.ctx.createGain()
    this.panner = this.ctx.createPanner()
    this.panner.panningModel = 'HRTF'
    this.panner.distanceModel = 'inverse'
    this.panner.refDistance = 1
    const reverb = this.ctx.createConvolver()
    reverb.buffer = this.makeImpulse(1.8, 2.5)
    const reverbGain = this.ctx.createGain()
    reverbGain.gain.value = 0.25
    node.connect(this.spatialDry).connect(this.master)
    node.connect(this.spatialIn)
    this.spatialIn.connect(this.panner).connect(this.spatialWet)
    this.spatialIn.connect(reverb).connect(reverbGain).connect(this.spatialWet)
    this.spatialWet.connect(this.master)
    this.master.connect(this.ctx.destination)

    // --- Eventos del elemento ---
    this.media.addEventListener('timeupdate', () =>
      this.listeners.time?.(this.media.currentTime, this.media.duration || 0)
    )
    this.media.addEventListener('loadedmetadata', () =>
      this.listeners.time?.(this.media.currentTime, this.media.duration || 0)
    )
    this.media.addEventListener('play', () => {
      if (this.stemsActive) void this.vocalsEl.play().catch(() => undefined)
    })
    this.media.addEventListener('pause', () => this.vocalsEl.pause())
    this.media.addEventListener('seeked', () => {
      if (this.stemsActive) this.vocalsEl.currentTime = this.media.currentTime
    })
    this.media.addEventListener('timeupdate', () => {
      // Corrige la deriva entre los dos elementos si supera 150 ms.
      if (this.stemsActive && !this.media.paused && Math.abs(this.vocalsEl.currentTime - this.media.currentTime) > 0.15)
        this.vocalsEl.currentTime = this.media.currentTime
    })
    this.media.addEventListener('play', () => this.listeners.state?.(true))
    this.media.addEventListener('pause', () => this.listeners.state?.(false))
    this.media.addEventListener('ended', () => this.listeners.ended?.())
  }

  on<K extends keyof Events>(event: K, cb: Events[K]): void {
    this.listeners[event] = cb
  }

  load(src: string): void {
    this.resetStems()
    this.originalSrc = src
    this.media.src = src
    this.media.load()
  }

  async play(): Promise<void> {
    if (this.ctx.state === 'suspended') await this.ctx.resume()
    await this.media.play()
  }

  pause(): void {
    this.media.pause()
  }

  seek(sec: number): void {
    this.media.currentTime = sec
  }

  setVolume(v: number): void {
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.015)
  }

  setEqBand(index: number, gainDb: number): void {
    this.eq[index]?.gain.setTargetAtTime(gainDb, this.ctx.currentTime, 0.01)
  }

  setVocalMode(mode: VocalMode, amount = 1): void {
    const t = this.ctx.currentTime
    const wet = mode === 'off' ? 0 : mode === 'instrumental' ? 1 : amount
    this.vocalWet.gain.setTargetAtTime(wet, t, 0.02)
    this.vocalDry.gain.setTargetAtTime(mode === 'instrumental' ? 0 : 1 - wet, t, 0.02)
  }

  setSpatial(enabled: boolean): void {
    const t = this.ctx.currentTime
    this.spatialWet.gain.setTargetAtTime(enabled ? 1 : 0, t, 0.05)
    this.spatialDry.gain.setTargetAtTime(enabled ? 0.25 : 1, t, 0.05)
    if (enabled && this.orbitTimer === null) {
      this.orbitTimer = window.setInterval(() => {
        this.orbitAngle += 0.025
        const r = 2
        const p = this.panner
        const t2 = this.ctx.currentTime
        p.positionX.setValueAtTime(Math.sin(this.orbitAngle) * r, t2)
        p.positionZ.setValueAtTime(Math.cos(this.orbitAngle) * r, t2)
      }, 40)
    } else if (!enabled && this.orbitTimer !== null) {
      clearInterval(this.orbitTimer)
      this.orbitTimer = null
    }
  }

  private resetStems(): void {
    this.stemToken++
    this.stemsActive = false
    this.vocalsEl.pause()
    this.vocalsEl.removeAttribute('src')
    this.vocalsGain.gain.value = 0
  }

  private ready(el: HTMLMediaElement): Promise<void> {
    return new Promise((resolve, reject) => {
      if (el.readyState >= 1) return resolve()
      const timer = setTimeout(() => done(new Error('Tiempo de espera al cargar el audio')), 15000)
      const ok = () => done()
      const fail = () => done(new Error('No se pudo cargar el audio separado'))
      const done = (err?: Error) => {
        clearTimeout(timer)
        el.removeEventListener('loadedmetadata', ok)
        el.removeEventListener('error', fail)
        err ? reject(err) : resolve()
      }
      el.addEventListener('loadedmetadata', ok)
      el.addEventListener('error', fail)
    })
  }

  /** Cambia a acompañamiento + voz (con `vocalLevel` de 0 a 1) manteniendo la posición. */
  async enableStems(urls: { vocals: string; accompaniment: string }, vocalLevel: number): Promise<void> {
    const token = ++this.stemToken
    const t = this.media.currentTime
    const wasPlaying = !this.media.paused
    this.media.pause()
    this.vocalsEl.src = urls.vocals
    this.vocalsEl.load()
    this.media.src = urls.accompaniment
    this.media.load()
    try {
      await Promise.all([this.ready(this.media), this.ready(this.vocalsEl)])
    } catch (e) {
      if (token === this.stemToken) await this.restoreOriginal(t, wasPlaying)
      throw e
    }
    if (token !== this.stemToken) return // cambió la pista mientras cargaba
    this.stemsActive = true
    this.media.currentTime = t
    this.vocalsEl.currentTime = t
    this.setStemVocalLevel(vocalLevel)
    if (wasPlaying) await this.play()
  }

  async disableStems(): Promise<void> {
    if (!this.stemsActive) return
    const t = this.media.currentTime
    const wasPlaying = !this.media.paused
    this.media.pause()
    this.resetStems()
    await this.restoreOriginal(t, wasPlaying)
  }

  private async restoreOriginal(t: number, wasPlaying: boolean): Promise<void> {
    this.stemsActive = false
    this.vocalsEl.pause()
    this.media.src = this.originalSrc
    this.media.load()
    await this.ready(this.media)
    this.media.currentTime = t
    if (wasPlaying) await this.play()
  }

  setStemVocalLevel(level: number): void {
    this.vocalsGain.gain.setTargetAtTime(Math.min(1, Math.max(0, level)), this.ctx.currentTime, 0.03)
  }

  private makeImpulse(seconds: number, decay: number): AudioBuffer {
    const len = Math.floor(this.ctx.sampleRate * seconds)
    const buf = this.ctx.createBuffer(2, len, this.ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const data = buf.getChannelData(c)
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
    }
    return buf
  }
}

let instance: AudioEngine | null = null
export function getEngine(): AudioEngine {
  if (!instance) instance = new AudioEngine()
  return instance
}
