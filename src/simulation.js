// === Simulacao da jogada (com slow-mo, pressure, efeitos) ===

import { distance, lerp } from './utils.js'
import { FIELD, yardToX, xToYard } from './field.js'
import { assignCoverage, updateDefense, checkInterception, checkTackle, checkSack } from './defense.js'

export const SIM_STATE = {
  IDLE: 'idle',
  SNAP: 'snap',
  RUNNING: 'running',
  THROWING: 'throwing',
  AFTER_CATCH: 'after_catch',
  QB_SCRAMBLE: 'qb_scramble',  // QB correndo com a bola
  RB_HANDOFF: 'rb_handoff',    // Handoff do QB pro RB
  PLAY_OVER: 'play_over',
}

export class Simulation {
  constructor(effects, audio) {
    this.state = SIM_STATE.IDLE
    this.ball = null
    this.result = null
    this.targetReceiver = null
    this.message = ''
    this.messageTimer = 0
    this.yardsGained = 0

    // Sistemas
    this.effects = effects
    this.audio = audio

    // Pressao no QB
    this.pressureTimer = 0
    this.pressureMax = 3.0     // segundos ate sack automatico

    // Tempo desde o snap (pra reaction delay da defesa)
    this.snapElapsed = 0
    this.pressureLevel = 0     // 0 a 1

    // Snap animation
    this.snapTimer = 0

    // Dificuldade
    this.difficulty = 1
    this.defenseScheme = 'man'

    // Callback
    this.onPlayEnd = null

    // Jogada de corrida
    this.isRunPlay = false
    this.runner = null
    this.handoffTimer = 0
    this.handoffDuration = 0.5 // segundos de animacao do handoff

    // Stats
    this.stats = {
      completions: 0,
      attempts: 0,
      touchdowns: 0,
      interceptions: 0,
      yardsTotal: 0,
      sacks: 0,
      rushAttempts: 0,
      rushYards: 0,
    }
  }

  start(offensePlayers, defensePlayers) {
    this.state = SIM_STATE.SNAP
    this.snapTimer = 0.2 // duracao do snap
    this.result = null
    this.message = ''
    this.ball = null
    this.ballAnim = null
    this.targetReceiver = null
    this.pressureTimer = 0
    this.pressureLevel = 0
    this.snapElapsed = 0

    // Resetar estado de corrida (isso eh um passe)
    this.isRunPlay = false
    this.runner = null
    this.handoffTimer = 0

    const qb = offensePlayers.find(p => p.role === 'qb')
    if (qb) qb.hasBall = true

    // Efeito de snap
    if (this.effects) {
      this.effects.spawnSnap(qb.x, qb.y)
    }
    if (this.audio) {
      this.audio.whistle(true)
    }

    // Dar impulso inicial aos receivers na direcao da rota (burst off the line)
    // OL nao recebe burst — fica parado bloqueando
    const receivers = offensePlayers.filter(p => p.role !== 'qb' && p.role !== 'ol')
    for (const r of receivers) {
      if (r.hasRoute && r.route.length >= 2) {
        const first = r.route[0]
        // Encontrar o primeiro ponto da rota que esteja longe o suficiente
        let target = r.route[Math.min(10, r.route.length - 1)]
        const dx = target.x - first.x
        const dy = target.y - first.y
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist > 1) {
          const burstSpeed = r.maxSpeed * 0.3 * FIELD.pxPerYard
          r.vx = (dx / dist) * burstSpeed
          r.vy = (dy / dist) * burstSpeed
          r.speed = r.maxSpeed * 0.3
        }
      }
    }

    // Atribuir cobertura
    assignCoverage(defensePlayers, receivers, this.defenseScheme)
  }

  // Iniciar jogada de corrida com handoff
  startRunPlay(offensePlayers, defensePlayers, runnerLabel) {
    this.state = SIM_STATE.SNAP
    this.snapTimer = 0.4
    this.snapElapsed = 0
    this.result = null
    this.message = ''
    this.ball = null
    this.ballAnim = null
    this.targetReceiver = null
    this.pressureTimer = 0
    this.pressureLevel = 0

    // Marcar como jogada de corrida
    this.isRunPlay = true
    this.handoffTimer = 0

    // Encontrar o runner pelo label
    this.runner = offensePlayers.find(p => p.label === runnerLabel) || null

    const qb = offensePlayers.find(p => p.role === 'qb')
    if (qb) qb.hasBall = true

    // Efeito de snap
    if (this.effects) {
      this.effects.spawnSnap(qb.x, qb.y)
    }
    if (this.audio) {
      this.audio.whistle(true)
    }

    // Atribuir cobertura
    const receivers = offensePlayers.filter(p => p.role !== 'qb')
    assignCoverage(defensePlayers, receivers, this.defenseScheme)

    // Stats de corrida
    this.stats.rushAttempts++
  }

  // QB decide correr com a bola
  qbScramble(qb) {
    if (this.state !== SIM_STATE.RUNNING) return
    if (!qb || !qb.hasBall) return

    this.state = SIM_STATE.QB_SCRAMBLE

    if (this.audio) this.audio.uiClick()
  }

  // Metodo antigo mantido pra compatibilidade (scramble, etc)
  throwBall(qb, receiver, arcAmount = 0, leadOffset = { x: 0, y: 0 }) {
    let targetPos = { x: receiver.x, y: receiver.y }
    if (receiver.hasRoute && receiver.routeIndex < receiver.route.length - 1) {
      const lookAhead = Math.min(receiver.routeIndex + 15, receiver.route.length - 1)
      targetPos = receiver.route[lookAhead]
    }
    targetPos.x += leadOffset.x
    targetPos.y += leadOffset.y
    this.throwBallTo(qb, targetPos.x, targetPos.y, arcAmount, receiver)
  }

  // Passe estilo estilingue: lanca pro ponto (targetX, targetY)
  // receiver = receiver mais proximo (pode ser null = incompleto garantido)
  throwBallTo(qb, targetX, targetY, arcAmount = 0, receiver = null) {
    if (this.state !== SIM_STATE.RUNNING) return
    if (this.isRunPlay) return

    const qbYard = xToYard(qb.x)
    const scrimmageYard = this.startYard || 25

    if (qbYard > scrimmageYard + 1) {
      if (this.effects) {
        this.effects.flash('rgba(255, 255, 0, 0.3)')
        this.effects.shake(5, 0.2)
      }
      if (this.audio) this.audio.whistle()
      this._endPlay('penalty', 'ILLEGAL FORWARD PASS! -5 YDS')
      return
    }

    this.state = SIM_STATE.THROWING
    this.targetReceiver = receiver
    this.stats.attempts++
    qb.hasBall = false
    qb.isThrowing = true

    if (this.effects) {
      this.effects.slowMo(0.35, 0.8)
    }
    if (this.audio) {
      this.audio.throwSound()
    }

    // Velocidade: bullet = rapido (0.05), lob = lento (0.02)
    const ballSpeed = 0.05 - arcAmount * 0.03

    this.ball = {
      x: qb.x,
      y: qb.y,
      startX: qb.x,
      startY: qb.y,
      targetX,
      targetY,
      progress: 0,
      speed: ballSpeed,
      arc: arcAmount,
    }
  }

  update(offensePlayers, defensePlayers, dt) {
    if (this.state === SIM_STATE.IDLE || this.state === SIM_STATE.PLAY_OVER) return

    this.snapElapsed += dt

    const qb = offensePlayers.find(p => p.role === 'qb')
    const receivers = offensePlayers.filter(p => p.role !== 'qb')

    // Snap animation
    if (this.state === SIM_STATE.SNAP) {
      this.snapTimer -= dt
      if (this.snapTimer <= 0) {
        // Jogada de corrida vai direto pro handoff
        this.state = this.isRunPlay ? SIM_STATE.RB_HANDOFF : SIM_STATE.RUNNING
      }
      return
    }

    // Handoff do QB pro RB
    if (this.state === SIM_STATE.RB_HANDOFF && this.runner && qb) {
      this.handoffTimer += dt

      // QB se move em direcao ao RB durante o handoff
      const handoffProgress = Math.min(1, this.handoffTimer / this.handoffDuration)
      qb.moveToward(this.runner, dt * 0.5)

      // Bola acompanha o QB durante o handoff
      if (!this.ball) {
        this.ball = { x: qb.x, y: qb.y }
      }
      this.ball.x = qb.x
      this.ball.y = qb.y

      // Handoff completo
      if (handoffProgress >= 1) {
        qb.hasBall = false
        this.runner.hasBall = true
        this.targetReceiver = this.runner
        this.state = SIM_STATE.AFTER_CATCH

        // Efeito visual do handoff
        if (this.effects) {
          this.effects.flash('rgba(37, 99, 235, 0.15)')
        }
        if (this.audio) this.audio.uiClick()

        this.message = 'HANDOFF!'
        this.messageTimer = 40
      }

      // Receivers/blockers seguem rotas durante o handoff
      for (const receiver of receivers) {
        if (receiver.hasRoute) {
          receiver.followRoute(dt)
        }
      }

      // Defesa se move normalmente durante handoff
      updateDefense(defensePlayers, this.ball || qb, qb, dt, this.difficulty, receivers, this.snapElapsed)
      return
    }

    // Receivers seguem rotas, OL bloqueia DL
    if (this.state === SIM_STATE.RUNNING || this.state === SIM_STATE.THROWING) {
      for (const player of receivers) {
        // OL: se move em direcao ao DL mais proximo pra bloquear
        if (player.role === 'ol') {
          let closestDL = null
          let closestDist = Infinity
          for (const def of defensePlayers) {
            if (def.role === 'dl' || def.state === 'blitzing') {
              const d = distance(player, def)
              if (d < closestDist) { closestDist = d; closestDL = def }
            }
          }
          if (closestDL && closestDist < FIELD.pxPerYard * 5) {
            player.moveToward(closestDL, dt)
          }
          continue
        }

        if (this.state === SIM_STATE.THROWING && this.ball) {
          const distToTarget = distance(player, { x: this.ball.targetX, y: this.ball.targetY })
          if (this.targetReceiver === player || distToTarget < 120) {
            player.moveToward({ x: this.ball.targetX, y: this.ball.targetY }, dt)
          } else if (player.hasRoute) {
            player.followRoute(dt)
          }
        } else if (player.hasRoute) {
          player.followRoute(dt)
        }
      }

      // Calcular quem esta aberto
      for (const receiver of receivers) {
        const openness = receiver.getOpenness(defensePlayers)
        receiver.isOpen = openness > receiver.radius * 4
      }
    }

    // Pressao no QB (so enquanto ele segura a bola)
    if (this.state === SIM_STATE.RUNNING && qb.hasBall) {
      this.pressureTimer += dt
      this.pressureLevel = Math.min(1, this.pressureTimer / this.pressureMax)

      // Aumentar velocidade da defesa com a pressao
      const pressureBoost = 1 + this.pressureLevel * 0.3

      // Check sack
      if (checkSack(defensePlayers, qb)) {
        this.stats.sacks++
        if (this.effects) {
          this.effects.shake(12, 0.4)
          this.effects.spawnTackle(qb.x, qb.y)
          this.effects.flash('rgba(220, 38, 38, 0.3)')
        }
        if (this.audio) {
          this.audio.tackleSound()
          this.audio.whistle()
        }
        this._endPlay('sack', 'SACK!')
        return
      }
    }

    // Atualizar defesa
    updateDefense(defensePlayers, this.ball || qb, qb, dt, this.difficulty, receivers, this.snapElapsed)

    // Bola em voo
    if (this.state === SIM_STATE.THROWING && this.ball) {
      this.ball.progress += this.ball.speed * dt * 60

      // Sem tracking — bola vai pro ponto exato que o jogador mirou
      // O receiver corre pro ponto da bola (nao o contrario)

      this.ball.x = lerp(
        { x: this.ball.startX, y: 0 },
        { x: this.ball.targetX, y: 0 },
        this.ball.progress
      ).x
      this.ball.y = lerp(
        { x: 0, y: this.ball.startY },
        { x: 0, y: this.ball.targetY },
        this.ball.progress
      ).y

      // Interceptacao — considerar altura da bola
      // A bola com arco alto passa por cima dos defensores no meio da trajetoria
      const arc = this.ball.arc || 0
      const t = this.ball.progress
      const ballHeight = arc * 80 * 4 * t * (1 - t)  // mesma formula do visual
      // Bola so pode ser interceptada se estiver baixa o suficiente (< 15px de altura)
      // Perto do inicio e do fim a bola esta baixa, no meio esta alta
      const canIntercept = ballHeight < 15

      for (const def of defensePlayers) {
        if (canIntercept && checkInterception(def, this.ball, def.radius * 1.3)) {
          // Chance de interceptacao baseada em COV + AWR do defensor
          const cov = def.stats?.cov || 70
          const awr = def.stats?.awr || 70
          // COV 90 + AWR 90 = 70% chance. COV 60 + AWR 60 = 25% chance
          const intChance = 0.1 + ((cov + awr) / 2 - 50) * 0.008
          if (Math.random() > Math.max(0.15, Math.min(0.8, intChance))) {
            // Defensor nao conseguiu pegar — bola passa
            continue
          }
          this.stats.interceptions++
          if (this.effects) {
            this.effects.shake(10, 0.3)
            this.effects.spawnInterception(this.ball.x, this.ball.y)
            this.effects.flash('rgba(220, 38, 38, 0.2)')
          }
          if (this.audio) {
            this.audio.crowdGroan()
            this.audio.whistle()
          }
          this._endPlay('interception', 'INTERCEPTADO!')
          return
        }
      }

      // Verificar catch — so quando a bola esta baixa o suficiente pra alcancar
      // (reutiliza arc, t, ballHeight calculados acima)
      const ballReachable = ballHeight < 20
      const ballNearEnd = ballReachable && this.ball.progress >= 0.6

      if (ballNearEnd) {
        // Encontrar o receiver mais proximo da bola
        let catcher = null
        let catchDist = Infinity

        for (const r of receivers) {
          if (r.role === 'ol') continue
          const d = distance(this.ball, r)
          if (d < catchDist) { catchDist = d; catcher = r }
        }

        // Raio de catch baseado no CTH (maior = pega bolas mais longe)
        const cth = catcher ? (catcher.stats?.cth || 75) : 0
        // Raio normal (perto do corpo)
        const normalRadius = catcher ? catcher.radius * (2.5 + cth / 40) : 0
        // Raio extendido (dive/jump — tentativa de pegar)
        const extendedRadius = normalRadius * 1.3

        if (catcher && catchDist < extendedRadius) {
          const isDive = catchDist > normalRadius  // bola longe = precisa de dive/jump

          // Ativar animacao de dive ou jump
          if (isDive) {
            // Direcao da bola relativa ao receiver
            const ballDx = this.ball.x - catcher.x
            catcher.animState = ''  // forcar troca de animacao
            catcher.catchAnimation = 1
          }

          // Bola chegou no ponto ou receiver conseguiu alcancar
          if (this.ball.progress >= 1 || catchDist < normalRadius) {
            // Chance de drop — dive tem mais chance de drop
            const baseDropChance = Math.max(0.02, 0.25 - cth * 0.0023)
            const dropChance = isDive ? Math.min(0.5, baseDropChance * 2.5) : baseDropChance

            if (Math.random() < dropChance) {
              if (this.audio) this.audio.whistle()
              if (this.effects) this.effects.flash('rgba(255, 200, 0, 0.15)')
              this._endPlay('incomplete', isDive ? 'DROPPED! (DIVE)' : 'DROPPED!')
              return
            }

            // CATCH!
            this.targetReceiver = catcher
            catcher.hasBall = true
            catcher.catchAnimation = 1
            qb.isThrowing = false
            this.state = SIM_STATE.AFTER_CATCH
            this.stats.completions++

            if (this.audio) this.audio.catchSound()
            if (this.effects) this.effects.flash('rgba(34, 197, 94, 0.15)')

            this.message = isDive ? 'DIVING CATCH!' : 'COMPLETE!'
            this.messageTimer = 60
            return
          }
        }
      }

      // Bola chegou e ninguem pegou = incompleto
      if (this.ball.progress >= 1) {
        if (this.audio) this.audio.whistle()
        if (this.effects) this.effects.flash('rgba(255, 255, 255, 0.1)')
        this._endPlay('incomplete', 'INCOMPLETO')
      }
    }

    // Apos catch
    if (this.state === SIM_STATE.AFTER_CATCH && this.targetReceiver) {
      const receiver = this.targetReceiver

      this.ball.x = receiver.x
      this.ball.y = receiver.y

      // Outros jogadores de ataque bloqueiam o defensor mais proximo
      for (const teammate of offensePlayers) {
        if (teammate === receiver || teammate.role === 'qb') continue
        // Encontrar defensor mais proximo pra bloquear
        let closestDef = null
        let closestDist = Infinity
        for (const def of defensePlayers) {
          const d = distance(teammate, def)
          if (d < closestDist) { closestDist = d; closestDef = def }
        }
        if (closestDef && closestDist < FIELD.pxPerYard * 8) {
          teammate.moveToward(closestDef, dt)
        } else if (closestDef) {
          // Se longe, correr na direcao do runner pra se posicionar
          teammate.moveToward(receiver, dt)
        }
      }

      // Defesa persegue o runner (via updateDefense que aplica penalidades)
      updateDefense(defensePlayers, receiver, qb, dt, this.difficulty, offensePlayers, this.snapElapsed)

      for (const def of defensePlayers) {
        if (def.state !== 'pursuing') def.state = 'pursuing'

        if (checkTackle(def, receiver)) {
          const yardLine = Math.round(xToYard(receiver.x))
          this.yardsGained = yardLine
          const gained = Math.max(0, yardLine - (this.startYard || 0))
          this.stats.yardsTotal += gained

          // Contabilizar yards de corrida separadamente
          if (this.isRunPlay) {
            this.stats.rushYards += gained
          }

          if (this.effects) {
            this.effects.shake(8, 0.3)
            this.effects.spawnTackle(receiver.x, receiver.y)
          }
          if (this.audio) {
            this.audio.tackleSound()
            this.audio.whistle()
          }
          this._endPlay('tackle', `TACKLE! ${yardLine} YDS`)
          return
        }
      }

      // Touchdown
      if (receiver.x >= FIELD.x + FIELD.width) {
        receiver.isCelebrating = true
        this.stats.touchdowns++
        const tdYards = Math.max(0, 100 - (this.startYard || 0))
        this.stats.yardsTotal += tdYards

        // Contabilizar yards de corrida no TD
        if (this.isRunPlay) {
          this.stats.rushYards += tdYards
        }

        if (this.effects) {
          this.effects.spawnTouchdown(receiver.x, receiver.y)
          this.effects.shake(15, 0.5)
          this.effects.flash('rgba(245, 158, 11, 0.3)')
        }
        if (this.audio) {
          this.audio.crowdCheer()
        }
        this._endPlay('touchdown', 'TOUCHDOWN!')
        return
      }

      // Fora do campo
      if (
        receiver.y <= FIELD.totalY ||
        receiver.y >= FIELD.totalY + FIELD.totalHeight
      ) {
        const yardLine = Math.round(xToYard(receiver.x))
        this.yardsGained = yardLine
        const oobGained = Math.max(0, yardLine - (this.startYard || 0))
        this.stats.yardsTotal += oobGained

        // Contabilizar yards de corrida no out of bounds
        if (this.isRunPlay) {
          this.stats.rushYards += oobGained
        }

        if (this.audio) this.audio.whistle()
        this._endPlay('out_of_bounds', `FORA! ${yardLine} YDS`)
        return
      }
    }

    // QB scramble (correndo com a bola)
    if (this.state === SIM_STATE.QB_SCRAMBLE && qb) {
      // Bola na mao do QB
      if (!this.ball) {
        this.ball = { x: qb.x, y: qb.y }
      }
      this.ball.x = qb.x
      this.ball.y = qb.y

      // Toda defesa persegue o QB
      for (const def of defensePlayers) {
        def.state = 'pursuing'
        def.moveToward(qb, dt)

        if (checkTackle(def, qb)) {
          const yardLine = Math.round(xToYard(qb.x))
          this.yardsGained = yardLine

          if (this.effects) {
            this.effects.shake(8, 0.3)
            this.effects.spawnTackle(qb.x, qb.y)
          }
          if (this.audio) {
            this.audio.tackleSound()
            this.audio.whistle()
          }
          this._endPlay('tackle', `TACKLE! ${yardLine} YDS`)
          return
        }
      }

      // QB touchdown
      if (qb.x >= FIELD.x + FIELD.width) {
        qb.isCelebrating = true
        this.stats.touchdowns++

        if (this.effects) {
          this.effects.spawnTouchdown(qb.x, qb.y)
          this.effects.shake(15, 0.5)
          this.effects.flash('rgba(245, 158, 11, 0.3)')
        }
        if (this.audio) this.audio.crowdCheer()
        this._endPlay('touchdown', 'RUSHING TD!')
        return
      }

      // QB fora do campo
      if (qb.y <= FIELD.totalY || qb.y >= FIELD.totalY + FIELD.totalHeight) {
        const yardLine = Math.round(xToYard(qb.x))
        this.yardsGained = yardLine
        if (this.audio) this.audio.whistle()
        this._endPlay('out_of_bounds', `FORA! ${yardLine} YDS`)
        return
      }

      // Receivers continuam correndo rotas (distracao)
      for (const receiver of receivers) {
        if (receiver.hasRoute) receiver.followRoute(dt)
      }
    }

    // Trails nos receivers durante simulacao
    if (this.effects && (this.state === SIM_STATE.RUNNING || this.state === SIM_STATE.AFTER_CATCH || this.state === SIM_STATE.QB_SCRAMBLE || this.state === SIM_STATE.RB_HANDOFF)) {
      receivers.forEach((r, i) => {
        if (r.hasRoute) {
          this.effects.addTrail(`off_${i}`, r.x, r.y, 'rgba(37, 99, 235, 0.5)')
        }
      })
    }

    if (this.messageTimer > 0) this.messageTimer--
  }

  _endPlay(result, message) {
    this.state = SIM_STATE.PLAY_OVER
    this.result = result
    this.message = message
    this.messageTimer = 150

    if (this.onPlayEnd) {
      this.onPlayEnd(result, this.yardsGained)
    }
  }

  drawBall(ctx, sprites) {
    if (!this.ball || this.state === SIM_STATE.IDLE) return

    const { x } = this.ball

    // Parabola: bola sobe no ar baseada no arc amount
    // 4 * arc * t * (1-t) = parabola que vai de 0 a arc no meio e volta a 0
    const arc = this.ball.arc || 0
    const t = this.ball.progress || 0
    const arcHeight = arc * 80 * 4 * t * (1 - t)  // max 80px de altura visual
    const y = this.ball.y - arcHeight

    // Sombra no chao quando a bola esta no ar
    if (this.state === SIM_STATE.THROWING && arcHeight > 2) {
      ctx.fillStyle = `rgba(0, 0, 0, ${0.15 + arc * 0.1})`
      ctx.beginPath()
      ctx.ellipse(x, this.ball.y + 2, 6 + arcHeight * 0.1, 3, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Trail quando em voo
    if (this.state === SIM_STATE.THROWING) {
      const trailLen = 8
      for (let i = 1; i <= trailLen; i++) {
        const t = Math.max(0, this.ball.progress - i * 0.025)
        const tx = lerp(
          { x: this.ball.startX, y: 0 },
          { x: this.ball.targetX, y: 0 },
          t
        ).x
        const ty = lerp(
          { x: 0, y: this.ball.startY },
          { x: 0, y: this.ball.targetY },
          t
        ).y

        ctx.fillStyle = `rgba(139, 69, 19, ${(trailLen - i) / trailLen * 0.3})`
        ctx.beginPath()
        ctx.ellipse(tx, ty, 4 - i * 0.3, 2.5 - i * 0.2, Math.PI / 4, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.shadowColor = 'rgba(245, 158, 11, 0.5)'
      ctx.shadowBlur = 10
    }

    // Tentar usar sprite da bola
    const ballSheet = sprites && sprites.get('ballSpiral')
    if (ballSheet && ballSheet.loaded && this.state === SIM_STATE.THROWING) {
      // Animar a bola girando
      if (!this.ballAnim) {
        this.ballAnim = sprites.createAnimation('ballSpiral', 0, ballSheet.cols - 1, 16)
      }
      this.ballAnim.update(1 / 60)

      // Aspecto real do frame (bola eh mais alta que larga no sprite)
      const ballH = 22
      const ballW = ballH * (ballSheet.frameWidth / ballSheet.frameHeight)

      // Rotacao: apontar na direcao do passe
      // A sprite da bola esta na vertical (ponta pra cima), entao -PI/2 = horizontal pra direita
      // Somamos o angulo do passe pra alinhar com a trajetoria
      const angle = Math.atan2(
        this.ball.targetY - this.ball.startY,
        this.ball.targetX - this.ball.startX
      )
      const rotation = angle + Math.PI / 2

      this.ballAnim.drawCentered(ctx, x, y, ballW, ballH, rotation)
      ctx.shadowBlur = 0
    } else {
      // Fallback: bola desenhada
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
      ctx.beginPath()
      ctx.ellipse(x + 2, y + 4, 8, 5, Math.PI / 4, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#8B4513'
      ctx.beginPath()
      ctx.ellipse(x, y, 8, 5, Math.PI / 4, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.ellipse(x, y, 5, 2, Math.PI / 4, 0, Math.PI * 2)
      ctx.stroke()
      ctx.shadowBlur = 0
    }
  }

  drawPressureBar(ctx, qb) {
    if (this.state !== SIM_STATE.RUNNING || !qb || !qb.hasBall) return
    if (this.pressureLevel <= 0) return

    // Barra maior e mais visivel
    const barWidth = 80
    const barHeight = 8
    const bx = qb.x - barWidth / 2
    const by = qb.y - qb.radius - 18

    const p = this.pressureLevel

    // Borda pulsante vermelha quando pressao > 70%
    if (p > 0.7) {
      const pulseAlpha = 0.4 + Math.sin(Date.now() * 0.012) * 0.3
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulseAlpha})`
      ctx.lineWidth = 2.5
      ctx.strokeRect(bx - 3, by - 3, barWidth + 6, barHeight + 6)
    }

    // Fundo
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.fillRect(bx - 1, by - 1, barWidth + 2, barHeight + 2)

    // Barra de pressao (verde -> amarelo -> vermelho)
    let color
    if (p < 0.4) color = '#22c55e'
    else if (p < 0.7) color = '#f59e0b'
    else color = '#ef4444'

    ctx.fillStyle = color
    ctx.fillRect(bx, by, barWidth * p, barHeight)

    // Pulsar quando critico
    if (p > 0.8) {
      ctx.fillStyle = `rgba(239, 68, 68, ${0.3 + Math.sin(Date.now() * 0.01) * 0.2})`
      ctx.fillRect(bx, by, barWidth * p, barHeight)
    }

    // Tick marks a cada 25% da barra
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'
    ctx.lineWidth = 1
    for (let i = 1; i <= 3; i++) {
      const tickX = bx + (barWidth * i) / 4
      ctx.beginPath()
      ctx.moveTo(tickX, by)
      ctx.lineTo(tickX, by + barHeight)
      ctx.stroke()
    }

    // Texto "HURRY!" quando pressao > 80%
    if (p > 0.8) {
      const textAlpha = 0.6 + Math.sin(Date.now() * 0.015) * 0.4
      ctx.fillStyle = `rgba(239, 68, 68, ${textAlpha})`
      ctx.font = 'bold 10px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.fillText('HURRY!', qb.x, by - 5)
    }
  }

  drawMessage(ctx, canvasWidth, canvasHeight) {
    if (!this.message || this.messageTimer <= 0) return

    const alpha = Math.min(1, this.messageTimer / 30)
    const isTD = this.result === 'touchdown'
    const isBad = this.result === 'interception' || this.result === 'sack'

    ctx.save()
    ctx.globalAlpha = alpha

    // Cor do texto
    if (isTD) ctx.fillStyle = '#f59e0b'
    else if (isBad) ctx.fillStyle = '#ef4444'
    else ctx.fillStyle = '#ffffff'

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)'
    ctx.lineWidth = 5
    ctx.font = `bold ${isTD ? 52 : 38}px monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // Efeito de escala no touchdown
    const scale = isTD ? 1 + Math.sin(Date.now() * 0.005) * 0.05 : 1
    ctx.save()
    ctx.translate(canvasWidth / 2, canvasHeight / 2)
    ctx.scale(scale, scale)

    ctx.strokeText(this.message, 0, 0)
    ctx.fillText(this.message, 0, 0)

    ctx.restore()
    ctx.restore()
  }
}
