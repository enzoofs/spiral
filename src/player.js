// === Classe dos jogadores (ofensivos e defensivos) ===

import { distance, lerp, normalize } from './utils.js'
import { FIELD } from './field.js'

const PLAYER_RADIUS_YARDS = 0.5

export const TEAM_COLORS = {
  offense: {
    fill: '#2563eb',
    stroke: '#1d4ed8',
    glow: 'rgba(37, 99, 235, 0.4)',
    qb: '#f59e0b',
    qbStroke: '#d97706',
    qbGlow: 'rgba(245, 158, 11, 0.4)',
  },
  defense: {
    fill: '#dc2626',
    stroke: '#b91c1c',
    glow: 'rgba(220, 38, 38, 0.3)',
  },
}

// Gerar stats aleatorios pra um jogador baseado na posicao
export { generateStats, calcOverall }

// Range tipico: 60-95, media ~78
function generateStats(role) {
  const r = () => Math.floor(60 + Math.random() * 35)  // 60-94
  const rHigh = () => Math.floor(70 + Math.random() * 28) // 70-97 (pra atributos primarios)

  const base = { spd: r(), acc: r(), agi: r(), cth: r(), rte: r(), bkt: r(), blk: r(), thp: r(), tha: r(), tkl: r(), cov: r(), prs: r(), awr: r() }

  // Boost atributos primarios por posicao
  switch (role) {
    case 'qb':
      base.thp = rHigh(); base.tha = rHigh(); base.awr = rHigh()
      break
    case 'wr':
      base.spd = rHigh(); base.cth = rHigh(); base.rte = rHigh(); base.agi = rHigh()
      break
    case 'rb':
      base.spd = rHigh(); base.agi = rHigh(); base.bkt = rHigh(); base.cth = rHigh()
      break
    case 'te':
      base.cth = rHigh(); base.blk = rHigh(); base.rte = rHigh()
      break
    case 'ol':
      base.blk = rHigh(); base.awr = rHigh()
      base.spd = Math.floor(45 + Math.random() * 20) // OL eh lento
      break
    case 'cb':
      base.spd = rHigh(); base.cov = rHigh(); base.agi = rHigh()
      break
    case 'lb':
      base.tkl = rHigh(); base.cov = rHigh(); base.prs = rHigh(); base.awr = rHigh()
      break
    case 'dl':
      base.prs = rHigh(); base.tkl = rHigh()
      base.spd = Math.floor(55 + Math.random() * 25)
      break
    case 'ss':
      base.tkl = rHigh(); base.cov = rHigh(); base.spd = rHigh()
      break
    case 'fs':
      base.cov = rHigh(); base.spd = rHigh(); base.awr = rHigh()
      break
  }

  return base
}

// Calcular overall baseado nos pesos da posicao
function calcOverall(stats, role) {
  const weights = {
    qb:  { thp: 30, tha: 30, spd: 15, awr: 25 },
    wr:  { spd: 25, cth: 25, rte: 25, agi: 15, bkt: 10 },
    rb:  { spd: 20, agi: 25, bkt: 25, blk: 10, cth: 20 },
    te:  { cth: 30, blk: 25, rte: 20, spd: 15, bkt: 10 },
    ol:  { blk: 60, awr: 25, spd: 15 },
    cb:  { spd: 30, cov: 35, awr: 20, agi: 15 },
    lb:  { tkl: 25, cov: 20, prs: 20, spd: 15, awr: 20 },
    dl:  { prs: 40, tkl: 25, spd: 15, awr: 20 },
    ss:  { cov: 30, spd: 25, tkl: 25, awr: 20 },
    fs:  { cov: 30, spd: 25, tkl: 20, awr: 25 },
  }
  const w = weights[role] || { spd: 50, awr: 50 }
  let total = 0, wSum = 0
  for (const [attr, weight] of Object.entries(w)) {
    total += (stats[attr] || 70) * weight
    wSum += weight
  }
  return Math.round(total / wSum)
}

export class Player {
  constructor({ x, y, role, team, label, stats }) {
    this.x = x
    this.y = y
    this.role = role
    this.team = team
    this.label = label

    // Stats individuais (0-99)
    this.stats = stats || generateStats(role)
    this.overall = calcOverall(this.stats, role)

    // Velocidade derivada dos stats (SPD 60 = 2.5 yd/s, SPD 99 = 5.5 yd/s)
    this.maxSpeed = this._getSpeedFromStats()
    this.speed = 0

    // Aceleracao derivada dos stats (ACC)
    this.accel = this._getAccelFromStats()
    this.decel = this.accel * 2.5

    // Velocidade atual como vetor
    this.vx = 0
    this.vy = 0

    // Rota
    this.route = []
    this.routeIndex = 0
    this.routeProgress = 0

    // Estado
    this.hasBall = false
    this.isSelected = false
    this.hasRoute = false
    this.isOpen = false
    this.isThrowing = false
    this.isCelebrating = false

    // Posicao original
    this.startX = x
    this.startY = y
    this.startLateral = 0

    // IA da defesa
    this.targetPlayer = null
    this.state = 'idle'

    // Visual
    this.pulsePhase = Math.random() * Math.PI * 2
    this.catchAnimation = 0

    // Direcao do movimento
    // Offense olha pra direita, defense olha pra esquerda (de frente pro ataque)
    this.facingX = team === 'defense' ? -1 : 1
    this.prevX = x
    this.prevY = y
    this.moving = false  // flag setada por followRoute/moveToward/moveWithInput

    // Sprite
    this.spriteAnim = null
    this.animState = ''
  }

  _getSpeedFromStats() {
    // SPD 50 = 2.0 yd/s, SPD 99 = 5.5 yd/s (escala linear)
    return 2.0 + (this.stats.spd - 50) * (3.5 / 49)
  }

  _getAccelFromStats() {
    // ACC 50 = 10, ACC 99 = 25
    return 10 + (this.stats.acc - 50) * (15 / 49)
  }

  get radius() {
    return PLAYER_RADIUS_YARDS * FIELD.pxPerYard
  }

  reset() {
    this.x = this.startX
    this.y = this.startY
    this.route = []
    this.routeIndex = 0
    this.routeProgress = 0
    this.hasBall = false
    this.isSelected = false
    this.hasRoute = false
    this.isOpen = false
    this.isThrowing = false
    this.isCelebrating = false
    this.state = 'idle'
    this.targetPlayer = null
    this.catchAnimation = 0
    this.facingX = this.team === 'defense' ? -1 : 1
    this.moving = false
    this.animState = ''
    this.spriteAnim = null
    this.speed = 0
    this.vx = 0
    this.vy = 0
  }

  containsPoint(px, py) {
    return distance({ x: this.x, y: this.y }, { x: px, y: py }) <= this.radius * 1.8
  }

  _updateFacing() {
    const dx = this.x - this.prevX
    // QB nunca vira pra tras — sempre olha pra frente (backpedal)
    if (this.role === 'qb') {
      this.facingX = 1  // offense sempre olha pra direita
    } else if (Math.abs(dx) > 0.5) {
      this.facingX = dx > 0 ? 1 : -1
    }
    this.prevX = this.x
    this.prevY = this.y
  }

  // Acelerar em direcao a velocidade-alvo
  _accelerate(targetVx, targetVy, dt) {
    const dvx = targetVx - this.vx
    const dvy = targetVy - this.vy

    // Determinar se esta acelerando ou freando
    // Se a direcao desejada eh oposta a atual = frenagem (cut)
    const dot = this.vx * targetVx + this.vy * targetVy
    const rate = dot < 0 ? this.decel : this.accel

    const dvLen = Math.sqrt(dvx * dvx + dvy * dvy)
    if (dvLen < 0.01) {
      this.vx = targetVx
      this.vy = targetVy
    } else {
      const step = rate * FIELD.pxPerYard * dt
      if (step >= dvLen) {
        this.vx = targetVx
        this.vy = targetVy
      } else {
        this.vx += (dvx / dvLen) * step
        this.vy += (dvy / dvLen) * step
      }
    }

    // Atualizar speed escalar
    this.speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy) / FIELD.pxPerYard
  }

  followRoute(dt) {
    if (!this.hasRoute) {
      this.moving = false
      return false
    }

    // Avancar routeIndex: encontrar o ponto da rota mais proximo do jogador
    // (projecao ao longo da rota, so avanca, nunca volta)
    while (this.routeIndex < this.route.length - 1) {
      const curr = this.route[this.routeIndex]
      const next = this.route[this.routeIndex + 1]
      // Vetor do segmento atual
      const segDx = next.x - curr.x
      const segDy = next.y - curr.y
      const segLen = Math.sqrt(segDx * segDx + segDy * segDy)
      if (segLen < 0.1) { this.routeIndex++; continue }
      // Projecao do jogador no segmento
      const t = ((this.x - curr.x) * segDx + (this.y - curr.y) * segDy) / (segLen * segLen)
      if (t > 0.8) {
        this.routeIndex++
      } else {
        break
      }
    }

    let targetX, targetY

    if (this.routeIndex >= this.route.length - 1) {
      // Rota acabou: continuar na mesma direcao (se indo pra frente)
      if (this.route.length >= 2) {
        const prev = this.route[this.route.length - 2]
        const last = this.route[this.route.length - 1]
        const dir = normalize({ x: last.x - prev.x, y: last.y - prev.y })

        // Se a direcao final eh pra tras (curl/comeback), parar e esperar
        if (dir.x < -0.1) {
          this._accelerate(0, 0, dt)
          this.x += this.vx * dt
          this.y += this.vy * dt
          this.moving = this.speed > 0.3
          this._updateFacing()
          return false
        }

        targetX = this.x + dir.x * 100
        targetY = this.y + dir.y * 100
      } else {
        this.moving = false
        return false
      }
    } else {
      // Calcular distancia acumulada ao longo da rota pra encontrar lookAhead
      // Olhar ~30px a frente ao longo da rota (nao em linha reta)
      const lookDist = Math.max(30, this.speed * FIELD.pxPerYard * 0.4)
      let accumulated = 0
      let lookIdx = this.routeIndex

      for (let i = this.routeIndex; i < this.route.length - 1; i++) {
        const d = distance(this.route[i], this.route[i + 1])
        accumulated += d
        lookIdx = i + 1
        if (accumulated >= lookDist) break
      }

      targetX = this.route[lookIdx].x
      targetY = this.route[lookIdx].y
    }

    // Direcao desejada
    const dx = targetX - this.x
    const dy = targetY - this.y
    const dist = Math.sqrt(dx * dx + dy * dy)

    if (dist > 0.5) {
      const dir = { x: dx / dist, y: dy / dist }
      const targetVx = dir.x * this.maxSpeed * FIELD.pxPerYard
      const targetVy = dir.y * this.maxSpeed * FIELD.pxPerYard
      this._accelerate(targetVx, targetVy, dt)
    }

    // Aplicar velocidade
    this.x += this.vx * dt
    this.y += this.vy * dt

    // Manter dentro do campo
    const sideMargin = FIELD.pxPerYard * 0.432 * 8
    this.x = Math.max(FIELD.totalX, Math.min(FIELD.totalX + FIELD.totalWidth, this.x))
    this.y = Math.max(FIELD.totalY + sideMargin, Math.min(FIELD.totalY + FIELD.totalHeight - sideMargin, this.y))

    this.moving = true
    this._updateFacing()
    return true
  }

  moveToward(target, dt) {
    const dx = target.x - this.x
    const dy = target.y - this.y
    const dist = Math.sqrt(dx * dx + dy * dy)

    if (dist < 2) {
      this.moving = false
      return
    }

    const dir = { x: dx / dist, y: dy / dist }
    const targetVx = dir.x * this.maxSpeed * FIELD.pxPerYard
    const targetVy = dir.y * this.maxSpeed * FIELD.pxPerYard
    this._accelerate(targetVx, targetVy, dt)

    this.x += this.vx * dt
    this.y += this.vy * dt
    this.moving = true
    this._updateFacing()
  }

  moveWithInput(movement, dt) {
    if (movement.x === 0 && movement.y === 0) {
      // Sem input = frear
      this._accelerate(0, 0, dt)
    } else {
      const targetVx = movement.x * this.maxSpeed * FIELD.pxPerYard
      const targetVy = movement.y * this.maxSpeed * FIELD.pxPerYard
      this._accelerate(targetVx, targetVy, dt)
    }

    this.x += this.vx * dt
    this.y += this.vy * dt
    this.x = Math.max(FIELD.totalX + 10, Math.min(FIELD.x + FIELD.width, this.x))
    const margin = FIELD.pxPerYard * 0.432 * 8
    this.y = Math.max(FIELD.totalY + margin, Math.min(FIELD.totalY + FIELD.totalHeight - margin, this.y))
    this.moving = this.speed > 0.3
    this._updateFacing()
  }

  getOpenness(defenders) {
    let minDist = Infinity
    for (const def of defenders) {
      const d = distance(this, def)
      if (d < minDist) minDist = d
    }
    return minDist
  }

  // Determinar animacao correta e atualizar (Retro Bowl sprites)
  updateAnimation(sprites, dt, isPlaying) {
    if (!sprites || !sprites.ready) return

    const isQB = this.role === 'qb'
    const isDefense = this.team === 'defense'

    // Antes do play: todo mundo parado
    if (!isPlaying) {
      if (this.animState !== 'idle') {
        this.animState = 'idle'
        const sheetName = isQB ? 'qbWalk' : (isDefense ? 'defStand' : 'stand')
        const anim = sprites.createAnimation(sheetName, 0, 0, 1)
        if (anim) {
          anim.loop = false
          this.spriteAnim = anim
        }
      }
      return
    }

    // Determinar estado
    let targetState
    if (this.isCelebrating) {
      targetState = 'celebrating'
    } else if (this.isThrowing) {
      targetState = 'throwing'
    } else if (this.catchAnimation > 0.5) {
      targetState = 'catching'
    } else if (this.hasBall && this.moving) {
      targetState = 'running_ball'
    } else if (this.moving) {
      targetState = 'running'
    } else {
      targetState = 'idle'
    }

    // Trocar animacao se estado mudou
    if (targetState !== this.animState) {
      this.animState = targetState

      let sheetName, fps = 10, loop = true

      if (isQB) {
        switch (targetState) {
          case 'throwing':   sheetName = 'qbThrow'; fps = 10; loop = false; break
          case 'running_ball':
          case 'running':    sheetName = 'qbWalk'; fps = 8; break
          default:           sheetName = 'qbAim'; fps = 1; loop = false; break
        }
      } else if (isDefense) {
        switch (targetState) {
          case 'running':
          case 'running_ball': sheetName = 'defRun'; fps = 10; break
          default:             sheetName = 'defStand'; fps = 1; loop = false; break
        }
      } else {
        switch (targetState) {
          case 'celebrating':  sheetName = 'celebrate'; fps = 6; break
          case 'catching':     sheetName = 'jumpCatchBall'; fps = 10; loop = false; break
          case 'running_ball': sheetName = 'runBall'; fps = 12; break
          case 'running':      sheetName = 'run'; fps = 12; break
          default:             sheetName = 'stand'; fps = 1; loop = false; break
        }
      }

      const sheet = sprites.get(sheetName)
      if (sheet && sheet.loaded) {
        const anim = sprites.createAnimation(sheetName, 0, sheet.frameCount - 1, fps)
        if (anim) {
          anim.loop = loop
          this.spriteAnim = anim
        }
      }
    }

    if (this.spriteAnim) {
      this.spriteAnim.update(dt)
    }
  }

  draw(ctx, sprites) {
    const r = this.radius
    const hasSprite = this.spriteAnim && this.spriteAnim.sheet && this.spriteAnim.sheet.loaded
    const flipX = this.facingX < 0

    // Tamanho do sprite proporcional ao campo (pixel art pequeno)
    const spriteW = r * 3.5
    let spriteH = spriteW
    if (hasSprite) {
      spriteH = spriteW * (this.spriteAnim.sheet.frameHeight / this.spriteAnim.sheet.frameWidth)
    }

    // Posicao do sprite (ancora no centro-inferior = pes)
    const groundY = this.y

    // Sombra no chao (3px acima do groundY pra ficar nos pes do sprite)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)'
    ctx.beginPath()
    ctx.ellipse(this.x, groundY - 3, r * 0.7, r * 0.25, 0, 0, Math.PI * 2)
    ctx.fill()

    // drawFrame — sem tinting, cores originais do sprite
    if (hasSprite && sprites) {
      this.spriteAnim.draw(ctx, this.x, groundY - 3, spriteW, spriteH, flipX)
    } else {
      this._drawCircleFallback(ctx)
    }

    // Indicador de "aberto" (pulsa verde)
    if (this.isOpen && !this.hasBall) {
      this.pulsePhase += 0.1
      const pulse = 0.5 + Math.sin(this.pulsePhase) * 0.5
      const openR = r + 4 + pulse * 3

      ctx.strokeStyle = `rgba(34, 197, 94, ${0.3 + pulse * 0.4})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(this.x, this.y, openR, 0, Math.PI * 2)
      ctx.stroke()
    }

    // Highlight se selecionado
    if (this.isSelected) {
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.setLineDash([4, 4])
      ctx.beginPath()
      ctx.arc(this.x, this.y, r + 4, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
    }

    // Fade do catch animation (sem ring visual)
    if (this.catchAnimation > 0) {
      this.catchAnimation -= 0.03
    }

    // Label embaixo
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
    ctx.font = `bold ${Math.max(7, r * 0.6)}px monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText(this.label, this.x, this.y + r * 0.7)
  }

  _drawCircleFallback(ctx) {
    const r = this.radius
    const colors = TEAM_COLORS[this.team]
    const isQB = this.role === 'qb'

    ctx.shadowColor = isQB ? colors.qbGlow : (colors.glow || 'transparent')
    ctx.shadowBlur = 6

    ctx.fillStyle = isQB ? colors.qb : colors.fill
    ctx.strokeStyle = isQB ? colors.qbStroke : colors.stroke
    ctx.lineWidth = 2

    ctx.beginPath()
    ctx.arc(this.x, this.y, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.shadowBlur = 0

    ctx.fillStyle = '#ffffff'
    ctx.font = `bold ${Math.max(8, r * 0.8)}px monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(this.label, this.x, this.y)

    if (this.hasBall) {
      ctx.fillStyle = '#8B4513'
      ctx.beginPath()
      ctx.ellipse(this.x + r + 4, this.y - r + 2, 5, 3, Math.PI / 4, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  drawRoute(ctx) {
    if (this.route.length < 2) return

    const routeLen = this.route.length
    let routeColor

    if (this.isSelected) {
      routeColor = '#ffffff'
    } else if (routeLen < 30) {
      routeColor = 'rgba(34, 197, 94, 0.7)'
    } else if (routeLen < 80) {
      routeColor = 'rgba(59, 130, 246, 0.7)'
    } else {
      routeColor = 'rgba(168, 85, 247, 0.7)'
    }

    ctx.strokeStyle = routeColor
    ctx.lineWidth = 3
    ctx.setLineDash([8, 4])

    ctx.beginPath()
    ctx.moveTo(this.route[0].x, this.route[0].y)
    for (let i = 1; i < this.route.length; i++) {
      ctx.lineTo(this.route[i].x, this.route[i].y)
    }
    ctx.stroke()
    ctx.setLineDash([])

    if (this.route.length >= 2) {
      const last = this.route[this.route.length - 1]
      const prev = this.route[this.route.length - 2]
      const angle = Math.atan2(last.y - prev.y, last.x - prev.x)
      const sz = 10

      ctx.fillStyle = routeColor
      ctx.beginPath()
      ctx.moveTo(last.x, last.y)
      ctx.lineTo(last.x - sz * Math.cos(angle - Math.PI / 6), last.y - sz * Math.sin(angle - Math.PI / 6))
      ctx.lineTo(last.x - sz * Math.cos(angle + Math.PI / 6), last.y - sz * Math.sin(angle + Math.PI / 6))
      ctx.closePath()
      ctx.fill()
    }
  }
}
