// === Sons do jogo (gerados proceduralmente com Web Audio API) ===

export class Audio {
  constructor() {
    this.ctx = null
    this.enabled = true
    this.volume = 0.3
  }

  // Inicializar audio context (precisa de interacao do usuario primeiro)
  init() {
    if (this.ctx) return
    this.ctx = new (window.AudioContext || window.webkitAudioContext)()
  }

  _ensureCtx() {
    if (!this.ctx) this.init()
    if (this.ctx.state === 'suspended') this.ctx.resume()
  }

  // Apito do juiz (snap / fim de jogada)
  whistle(short = false) {
    if (!this.enabled) return
    this._ensureCtx()

    const duration = short ? 0.15 : 0.4
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(800, this.ctx.currentTime)
    osc.frequency.linearRampToValueAtTime(
      short ? 900 : 600,
      this.ctx.currentTime + duration
    )

    gain.gain.setValueAtTime(this.volume * 0.4, this.ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration)

    osc.connect(gain)
    gain.connect(this.ctx.destination)
    osc.start()
    osc.stop(this.ctx.currentTime + duration)
  }

  // Som do passe (whoosh)
  throwSound() {
    if (!this.enabled) return
    this._ensureCtx()

    const duration = 0.25
    const noise = this.ctx.createBufferSource()
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * duration, this.ctx.sampleRate)
    const data = buffer.getChannelData(0)

    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
    }

    noise.buffer = buffer
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(2000, this.ctx.currentTime)
    filter.frequency.linearRampToValueAtTime(4000, this.ctx.currentTime + duration)
    filter.Q.value = 2

    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(this.volume * 0.3, this.ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration)

    noise.connect(filter)
    filter.connect(gain)
    gain.connect(this.ctx.destination)
    noise.start()
  }

  // Som de catch (pop)
  catchSound() {
    if (!this.enabled) return
    this._ensureCtx()

    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(400, this.ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(200, this.ctx.currentTime + 0.1)

    gain.gain.setValueAtTime(this.volume * 0.5, this.ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1)

    osc.connect(gain)
    gain.connect(this.ctx.destination)
    osc.start()
    osc.stop(this.ctx.currentTime + 0.15)
  }

  // Impacto de tackle
  tackleSound() {
    if (!this.enabled) return
    this._ensureCtx()

    const duration = 0.2
    const noise = this.ctx.createBufferSource()
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * duration, this.ctx.sampleRate)
    const data = buffer.getChannelData(0)

    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2)
    }

    noise.buffer = buffer
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 500

    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(this.volume * 0.6, this.ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration)

    noise.connect(filter)
    filter.connect(gain)
    gain.connect(this.ctx.destination)
    noise.start()
  }

  // Crowd cheer (touchdown)
  crowdCheer() {
    if (!this.enabled) return
    this._ensureCtx()

    const duration = 1.5

    // Ruido de multidao
    const noise = this.ctx.createBufferSource()
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * duration, this.ctx.sampleRate)
    const data = buffer.getChannelData(0)

    for (let i = 0; i < data.length; i++) {
      const env = Math.sin((i / data.length) * Math.PI) // envelope
      data[i] = (Math.random() * 2 - 1) * env
    }

    noise.buffer = buffer

    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1200
    filter.Q.value = 0.5

    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(this.volume * 0.4, this.ctx.currentTime)

    noise.connect(filter)
    filter.connect(gain)
    gain.connect(this.ctx.destination)
    noise.start()

    // Tom agudo de celebracao
    const osc = this.ctx.createOscillator()
    const oscGain = this.ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(523, this.ctx.currentTime)
    osc.frequency.setValueAtTime(659, this.ctx.currentTime + 0.3)
    osc.frequency.setValueAtTime(784, this.ctx.currentTime + 0.6)

    oscGain.gain.setValueAtTime(this.volume * 0.15, this.ctx.currentTime)
    oscGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 1)

    osc.connect(oscGain)
    oscGain.connect(this.ctx.destination)
    osc.start()
    osc.stop(this.ctx.currentTime + 1)
  }

  // Crowd groan (interceptacao / turnover)
  crowdGroan() {
    if (!this.enabled) return
    this._ensureCtx()

    const duration = 0.8
    const noise = this.ctx.createBufferSource()
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * duration, this.ctx.sampleRate)
    const data = buffer.getChannelData(0)

    for (let i = 0; i < data.length; i++) {
      const env = 1 - (i / data.length)
      data[i] = (Math.random() * 2 - 1) * env * 0.5
    }

    noise.buffer = buffer

    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 600

    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(this.volume * 0.3, this.ctx.currentTime)

    noise.connect(filter)
    filter.connect(gain)
    gain.connect(this.ctx.destination)
    noise.start()
  }

  // Beep da UI
  uiClick() {
    if (!this.enabled) return
    this._ensureCtx()

    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sine'
    osc.frequency.value = 600

    gain.gain.setValueAtTime(this.volume * 0.15, this.ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.05)

    osc.connect(gain)
    gain.connect(this.ctx.destination)
    osc.start()
    osc.stop(this.ctx.currentTime + 0.05)
  }

  toggle() {
    this.enabled = !this.enabled
    return this.enabled
  }
}
