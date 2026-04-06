// === Efeitos visuais: particulas, screen shake, slow-mo, trails ===

import { FIELD } from './field.js'

// --- PARTICULAS ---

class Particle {
  constructor(x, y, color, vx, vy, life, size) {
    this.x = x
    this.y = y
    this.color = color
    this.vx = vx
    this.vy = vy
    this.life = life
    this.maxLife = life
    this.size = size
    this.gravity = 80
  }

  update(dt) {
    this.x += this.vx * dt
    this.y += this.vy * dt
    this.vy += this.gravity * dt
    this.life -= dt
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife)
    ctx.globalAlpha = alpha
    ctx.fillStyle = this.color
    ctx.fillRect(
      this.x - this.size / 2,
      this.y - this.size / 2,
      this.size * alpha + 1,
      this.size * alpha + 1
    )
    ctx.globalAlpha = 1
  }

  get isDead() {
    return this.life <= 0
  }
}

export class Effects {
  constructor() {
    this.particles = []
    this.trails = []         // trail points pra cada jogador

    // Screen shake
    this.shakeIntensity = 0
    this.shakeDuration = 0
    this.shakeTimer = 0
    this.shakeOffsetX = 0
    this.shakeOffsetY = 0

    // Slow motion
    this.slowMoScale = 1     // 1 = normal, 0.3 = slow
    this.slowMoTarget = 1
    this.slowMoDuration = 0
    this.slowMoTimer = 0

    // Flash de tela
    this.flashColor = null
    this.flashAlpha = 0
  }

  // --- PARTICULAS ---

  // Confete de touchdown
  spawnTouchdown(x, y) {
    const colors = ['#f59e0b', '#ef4444', '#22c55e', '#3b82f6', '#a855f7', '#ffffff']

    for (let i = 0; i < 80; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = 100 + Math.random() * 250
      const color = colors[Math.floor(Math.random() * colors.length)]

      this.particles.push(new Particle(
        x, y, color,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 150, // impulso pra cima
        1.5 + Math.random() * 1.5,
        3 + Math.random() * 5
      ))
    }
  }

  // Impacto de tackle
  spawnTackle(x, y) {
    for (let i = 0; i < 25; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = 50 + Math.random() * 120

      this.particles.push(new Particle(
        x, y, '#ffffff',
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0.4 + Math.random() * 0.4,
        2 + Math.random() * 3
      ))
    }
  }

  // Sparks na interceptacao
  spawnInterception(x, y) {
    for (let i = 0; i < 35; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = 60 + Math.random() * 150

      this.particles.push(new Particle(
        x, y,
        Math.random() > 0.5 ? '#ef4444' : '#fbbf24',
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 80,
        0.6 + Math.random() * 0.6,
        2 + Math.random() * 4
      ))
    }
  }

  // Puff quando o snap acontece
  spawnSnap(x, y) {
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = 20 + Math.random() * 40

      this.particles.push(new Particle(
        x, y, 'rgba(255,255,255,0.6)',
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0.3 + Math.random() * 0.3,
        2 + Math.random() * 2
      ))
    }
  }

  // --- TRAILS ---

  // Adicionar ponto de trail pra um jogador
  addTrail(id, x, y, color) {
    if (!this.trails[id]) {
      this.trails[id] = []
    }

    this.trails[id].push({ x, y, color, alpha: 1 })

    // Limitar tamanho do trail
    if (this.trails[id].length > 15) {
      this.trails[id].shift()
    }
  }

  clearTrails() {
    this.trails = []
  }

  // --- SCREEN SHAKE ---

  shake(intensity, duration) {
    this.shakeIntensity = intensity
    this.shakeDuration = duration
    this.shakeTimer = duration
  }

  // --- SLOW MOTION ---

  slowMo(scale, duration) {
    this.slowMoTarget = scale
    this.slowMoDuration = duration
    this.slowMoTimer = duration
  }

  // --- FLASH ---

  flash(color, alpha = 0.3) {
    this.flashColor = color
    this.flashAlpha = alpha
  }

  // --- TRANSICAO ENTRE JOGADAS ---

  startTransition(duration = 0.6) {
    this.transitionProgress = 0
    this.transitionDuration = duration
    this.transitionActive = true
  }

  get isTransitioning() {
    return this.transitionActive && this.transitionProgress < 1
  }

  // --- UPDATE ---

  update(dt) {
    // Particulas
    for (const p of this.particles) {
      p.update(dt)
    }
    this.particles = this.particles.filter(p => !p.isDead)

    // Trails fade
    for (const id in this.trails) {
      for (const point of this.trails[id]) {
        point.alpha -= dt * 3
      }
      this.trails[id] = this.trails[id].filter(p => p.alpha > 0)
    }

    // Screen shake
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt
      const progress = this.shakeTimer / this.shakeDuration
      const intensity = this.shakeIntensity * progress
      this.shakeOffsetX = (Math.random() - 0.5) * intensity * 2
      this.shakeOffsetY = (Math.random() - 0.5) * intensity * 2
    } else {
      this.shakeOffsetX = 0
      this.shakeOffsetY = 0
    }

    // Slow motion
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= dt
      this.slowMoScale = this.slowMoTarget
    } else {
      // Voltar ao normal suavemente
      this.slowMoScale += (1 - this.slowMoScale) * 0.05
      if (Math.abs(this.slowMoScale - 1) < 0.01) this.slowMoScale = 1
    }

    // Flash fade
    if (this.flashAlpha > 0) {
      this.flashAlpha -= dt * 4
    }

    // Transicao
    if (this.transitionActive) {
      this.transitionProgress += dt / (this.transitionDuration || 0.6)
      if (this.transitionProgress >= 1) {
        this.transitionProgress = 1
        this.transitionActive = false
      }
    }
  }

  // --- DRAW ---

  // Aplicar shake (chamar antes de desenhar)
  applyShake(ctx) {
    ctx.translate(this.shakeOffsetX, this.shakeOffsetY)
  }

  // Desenhar particulas
  drawParticles(ctx) {
    for (const p of this.particles) {
      p.draw(ctx)
    }
  }

  // Desenhar trails
  drawTrails(ctx) {
    for (const id in this.trails) {
      const trail = this.trails[id]
      if (trail.length < 2) continue

      for (let i = 1; i < trail.length; i++) {
        const prev = trail[i - 1]
        const curr = trail[i]

        ctx.strokeStyle = curr.color
        ctx.globalAlpha = curr.alpha * 0.5
        ctx.lineWidth = 3 * curr.alpha
        ctx.beginPath()
        ctx.moveTo(prev.x, prev.y)
        ctx.lineTo(curr.x, curr.y)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  }

  // Desenhar flash
  drawFlash(ctx, width, height) {
    if (this.flashAlpha > 0 && this.flashColor) {
      ctx.fillStyle = this.flashColor
      ctx.globalAlpha = Math.max(0, this.flashAlpha)
      ctx.fillRect(0, 0, width, height)
      ctx.globalAlpha = 1
    }
  }

  // Transicao: cortina preta que abre (wipe horizontal)
  drawTransition(ctx, width, height) {
    if (!this.transitionActive) return

    const p = this.transitionProgress
    // Fase 1 (0-0.5): cortina fecha. Fase 2 (0.5-1): cortina abre
    const alpha = p < 0.5
      ? p * 2          // 0 -> 1
      : (1 - p) * 2    // 1 -> 0

    if (alpha > 0.01) {
      ctx.fillStyle = `rgba(15, 15, 26, ${alpha})`
      ctx.fillRect(0, 0, width, height)
    }
  }

  // Indicador de slow-mo
  drawSlowMoIndicator(ctx, width) {
    if (this.slowMoScale < 0.95) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)'
      ctx.font = 'bold 14px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('⟐ SLOW MO ⟐', width / 2, 80)
    }
  }
}
