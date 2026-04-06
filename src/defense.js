// === IA da defesa — esquemas realistas (Cover 1/2/3/4, Man, Blitz, Tampa 2) ===

import { distance, normalize } from './utils.js'
import { FIELD } from './field.js'

// Converter yards laterais pra pixels (campo achatado)
const LATERAL_RATIO = 0.432
function yardsToPxLateral(yards) { return yards * FIELD.pxPerYard * LATERAL_RATIO }
function yardsToPxDepth(yards) { return yards * FIELD.pxPerYard }

// ========================
// ATRIBUICAO DE COBERTURA
// ========================

export function assignCoverage(defenders, receivers, scheme = 'man') {
  // Resetar estado de todos
  for (const def of defenders) {
    def.targetPlayer = null
    def.zoneTracking = null
    def.coverType = null
    def.zoneY = undefined
    def.zoneDepth = undefined
    def.zoneLateralRange = undefined
  }

  // DL sempre faz pass rush (blitz no QB)
  for (const def of defenders) {
    if (def.role === 'dl') {
      def.state = 'blitzing'
      def.coverType = 'pass_rush'
    }
  }

  // Filtrar receivers: OL nao conta como receiver pra cobertura
  const eligibleReceivers = receivers.filter(r => r.role !== 'ol')

  // Atribuir cobertura so pros nao-DL
  const coverageDefs = defenders.filter(d => d.role !== 'dl')

  switch (scheme) {
    case 'cover1': assignCover1(coverageDefs, eligibleReceivers); break
    case 'cover2': assignCover2(coverageDefs); break
    case 'cover3': assignCover3(coverageDefs); break
    case 'cover4': assignCover4(coverageDefs); break
    case 'man':    assignManCoverage(coverageDefs, eligibleReceivers); break
    case 'blitz':  assignBlitzCoverage(coverageDefs, eligibleReceivers); break
    case 'tampa2': assignTampa2(coverageDefs); break
    case 'zone':   assignCover2(coverageDefs); break
    default:       assignManCoverage(coverageDefs, eligibleReceivers); break
  }
}

// --- Cover 1 (Man Free) ---
// 1 FS deep centerfield, 5 em man coverage
function assignCover1(defenders, receivers) {
  // Ultimo defensor joga centerfield (FS)
  const fs = defenders[defenders.length - 1]
  fs.state = 'centerfield'
  fs.coverType = 'deep_center'

  // Resto faz man coverage
  const manDefenders = defenders.slice(0, -1)
  assignManToReceivers(manDefenders, receivers)
}

// --- Cover 2 ---
// 2 safeties deep (metades), 2 CBs em flat zones, 2 LBs em hook zones
function assignCover2(defenders) {
  const zones = [
    { state: 'zone', coverType: 'flat',      zoneY: 10, zoneDepth: 10, zoneLateral: 12 },
    { state: 'zone', coverType: 'flat',      zoneY: 43, zoneDepth: 10, zoneLateral: 12 },
    { state: 'zone', coverType: 'hook',      zoneY: 18, zoneDepth: 15, zoneLateral: 10 },
    { state: 'zone', coverType: 'hook',      zoneY: 35, zoneDepth: 15, zoneLateral: 10 },
    { state: 'zone', coverType: 'deep_half', zoneY: 14, zoneDepth: 25, zoneLateral: 14 },
    { state: 'zone', coverType: 'deep_half', zoneY: 39, zoneDepth: 25, zoneLateral: 14 },
  ]
  applyZones(defenders, zones)
}

// --- Cover 3 ---
// 3 deep (tercos), 3 underneath
function assignCover3(defenders) {
  const zones = [
    { state: 'zone', coverType: 'flat',       zoneY: 10, zoneDepth: 10, zoneLateral: 12 },
    { state: 'zone', coverType: 'flat',       zoneY: 43, zoneDepth: 10, zoneLateral: 12 },
    { state: 'zone', coverType: 'hook',       zoneY: 26, zoneDepth: 15, zoneLateral: 14 },
    { state: 'zone', coverType: 'deep_third', zoneY: 10, zoneDepth: 30, zoneLateral: 10 },
    { state: 'zone', coverType: 'deep_third', zoneY: 26, zoneDepth: 30, zoneLateral: 10 },
    { state: 'zone', coverType: 'deep_third', zoneY: 43, zoneDepth: 30, zoneLateral: 10 },
  ]
  applyZones(defenders, zones)
}

// --- Cover 4 (Quarters) ---
// 4 deep (quartos), 2 underneath
function assignCover4(defenders) {
  const zones = [
    { state: 'zone', coverType: 'hook',         zoneY: 20, zoneDepth: 12, zoneLateral: 12 },
    { state: 'zone', coverType: 'hook',         zoneY: 33, zoneDepth: 12, zoneLateral: 12 },
    { state: 'zone', coverType: 'deep_quarter', zoneY: 10, zoneDepth: 30, zoneLateral: 8 },
    { state: 'zone', coverType: 'deep_quarter', zoneY: 20, zoneDepth: 30, zoneLateral: 8 },
    { state: 'zone', coverType: 'deep_quarter', zoneY: 33, zoneDepth: 30, zoneLateral: 8 },
    { state: 'zone', coverType: 'deep_quarter', zoneY: 43, zoneDepth: 30, zoneLateral: 8 },
  ]
  applyZones(defenders, zones)
}

// --- Man Coverage ---
function assignManCoverage(defenders, receivers) {
  assignManToReceivers([...defenders], receivers)
}

// --- Blitz ---
// 2 LBs blitz, resto man
function assignBlitzCoverage(defenders, receivers) {
  // Indices 2 e 3 (LBs na formacao) fazem blitz
  const blitzIndices = [2, 3]
  const manDefs = []

  defenders.forEach((def, i) => {
    if (blitzIndices.includes(i)) {
      def.state = 'blitzing'
      def.coverType = 'blitz'
    } else {
      manDefs.push(def)
    }
  })

  assignManToReceivers(manDefs, receivers)
}

// --- Tampa 2 ---
// Cover 2 mas o MLB corre pro deep middle
function assignTampa2(defenders) {
  const zones = [
    { state: 'zone', coverType: 'flat',       zoneY: 10, zoneDepth: 10, zoneLateral: 12 },
    { state: 'zone', coverType: 'flat',       zoneY: 43, zoneDepth: 10, zoneLateral: 12 },
    { state: 'zone', coverType: 'hook',       zoneY: 18, zoneDepth: 12, zoneLateral: 10 },
    { state: 'zone', coverType: 'tampa_mid',  zoneY: 26, zoneDepth: 25, zoneLateral: 10 },
    { state: 'zone', coverType: 'deep_half',  zoneY: 14, zoneDepth: 25, zoneLateral: 14 },
    { state: 'zone', coverType: 'deep_half',  zoneY: 39, zoneDepth: 25, zoneLateral: 14 },
  ]
  applyZones(defenders, zones)
}

// --- Helpers ---

function applyZones(defenders, zones) {
  defenders.forEach((def, i) => {
    const zone = zones[i % zones.length]
    def.state = zone.state
    def.coverType = zone.coverType
    def.zoneY = zone.zoneY
    def.zoneDepth = zone.zoneDepth
    def.zoneLateralRange = zone.zoneLateral
    def.targetPlayer = null
    def.zoneTracking = null
  })
}

function assignManToReceivers(defenders, receivers) {
  const available = [...defenders]

  for (const receiver of receivers) {
    if (available.length === 0) break

    let closest = 0
    let closestDist = Infinity

    for (let i = 0; i < available.length; i++) {
      const d = distance(available[i], receiver)
      if (d < closestDist) {
        closestDist = d
        closest = i
      }
    }

    available[closest].targetPlayer = receiver
    available[closest].state = 'covering'
    available[closest].coverType = 'man'
    available.splice(closest, 1)
  }

  // Sobrando = centerfield
  for (const def of available) {
    def.state = 'centerfield'
    def.coverType = 'deep_center'
  }
}

// ========================
// UPDATE (cada frame)
// ========================

export function updateDefense(defenders, ball, qb, dt, difficulty = 1, receivers = [], snapElapsed = 0) {
  const reactionMult = 0.7 + difficulty * 0.08
  const reactionDelay = Math.max(0.15, 0.6 - difficulty * 0.1)
  const isReacting = snapElapsed < reactionDelay

  // Bola no ar?
  const ballInAir = ball && ball.progress !== undefined && ball.progress < 1

  for (const def of defenders) {
    // Delay pos-snap — AWR alto reage mais rapido
    const awr = def.stats?.awr || 70
    const personalDelay = reactionDelay * (1.3 - awr * 0.005) // AWR 99 = 0.8x delay, AWR 50 = 1.05x
    if (snapElapsed < personalDelay && def.state !== 'blitzing') {
      def.x += (Math.random() - 0.4) * FIELD.pxPerYard * dt * 0.3
      continue
    }

    // Block penalty — BLK do bloqueador vs PRS do defensor
    let blockPenalty = 1.0
    for (const rec of receivers) {
      const isBlocker = rec.role === 'ol' || (rec.hasRoute && rec.route.length <= 5)
      if (isBlocker) {
        const dist = distance(def, rec)
        const blockRange = FIELD.pxPerYard * (rec.role === 'ol' ? 2.5 : 3)
        if (dist < blockRange) {
          // BLK vs PRS determina quao efetivo eh o bloqueio
          const blk = rec.stats?.blk || 70
          const prs = def.stats?.prs || 70
          // BLK 90 vs PRS 60 = minPenalty 0.05 (quase parado)
          // BLK 60 vs PRS 90 = minPenalty 0.45 (passa facil)
          const minPenalty = Math.max(0.05, 0.25 - (blk - prs) * 0.007)
          blockPenalty = Math.min(blockPenalty, minPenalty + (dist / blockRange) * (1 - minPenalty))
        }
      }
    }

    const mult = reactionMult * blockPenalty

    switch (def.state) {
      case 'covering':
        updateManCoverage(def, dt, mult)
        break
      case 'zone':
        updateZoneCoverage(def, dt, mult, receivers, ballInAir, ball)
        break
      case 'blitzing':
        updateBlitz(def, qb, dt, mult)
        break
      case 'centerfield':
        updateCenterfield(def, ball, qb, receivers, dt, mult)
        break
      case 'pursuing':
        updatePursue(def, ball, dt, mult)
        break
    }

    // Marcar como movendo (pra animacao)
    def.moving = def.state !== 'idle'
    def._updateFacing()

    // Clamp ao campo
    const margin = yardsToPxLateral(3)
    def.x = Math.max(FIELD.totalX, Math.min(FIELD.totalX + FIELD.totalWidth, def.x))
    def.y = Math.max(FIELD.totalY + margin, Math.min(FIELD.totalY + FIELD.totalHeight - margin, def.y))
  }
}

// ========================
// COMPORTAMENTOS
// ========================

// --- Man Coverage ---
function updateManCoverage(def, dt, mult) {
  const target = def.targetPlayer
  if (!target) return

  // Prever posicao futura do receiver
  let targetPos = { x: target.x, y: target.y }
  if (target.hasRoute && target.routeIndex < target.route.length - 2) {
    const lookAhead = Math.min(target.routeIndex + Math.floor(6 * mult), target.route.length - 1)
    targetPos = target.route[lookAhead]
  }

  const dir = normalize({ x: targetPos.x - def.x, y: targetPos.y - def.y })
  const speed = def.maxSpeed * FIELD.pxPerYard * dt * 0.82 * mult
  def.x += dir.x * speed
  def.y += dir.y * speed
}

// --- Zone Coverage (inteligente) ---
function updateZoneCoverage(def, dt, mult, receivers, ballInAir, ball) {
  const zoneY = def.zoneY !== undefined ? def.zoneY : 26.65
  const zoneCenterY = FIELD.y + (zoneY / 53.3) * FIELD.height

  // Posicao X da zona: depth yards a frente da posicao inicial do defensor
  const zoneDepthPx = yardsToPxDepth(def.zoneDepth || 12)
  const lateralRangePx = yardsToPxLateral(def.zoneLateralRange || 10)

  const isDeep = def.coverType === 'deep_half' || def.coverType === 'deep_third' ||
                 def.coverType === 'deep_quarter' || def.coverType === 'tampa_mid'

  // Se a bola ta no ar, TODOS os zone defenders reagem
  if (ballInAir && ball) {
    const dir = normalize({ x: ball.targetX - def.x, y: ball.targetY - def.y })
    const speed = def.maxSpeed * FIELD.pxPerYard * dt * mult * (isDeep ? 0.9 : 0.7)
    def.x += dir.x * speed
    def.y += dir.y * speed
    return
  }

  // Encontrar receiver mais proximo DENTRO da zona
  let closestInZone = null
  let closestDist = Infinity

  for (const receiver of receivers) {
    const lateralDist = Math.abs(receiver.y - zoneCenterY)
    const depthDist = Math.abs(receiver.x - def.x)

    if (lateralDist < lateralRangePx && depthDist < zoneDepthPx) {
      const dist = distance(def, receiver)
      if (dist < closestDist) {
        closestDist = dist
        closestInZone = receiver
      }
    }
  }

  if (closestInZone) {
    // Receiver na zona — se posicionar ENTRE o receiver e o QB (nao correr atras dele)
    def.zoneTracking = closestInZone

    // Ficar entre o receiver e onde a bola viria (um pouco a frente)
    const targetX = closestInZone.x + yardsToPxDepth(2)
    const targetY = closestInZone.y

    const dir = normalize({ x: targetX - def.x, y: targetY - def.y })
    const speed = def.maxSpeed * FIELD.pxPerYard * dt * mult * 0.75
    def.x += dir.x * speed
    def.y += dir.y * speed
  } else {
    // Nenhum receiver na zona — manter posicao na zona
    def.zoneTracking = null

    // Deep zones fazem backpedal (andam pra tras lentamente)
    if (isDeep) {
      const targetX = def.x + yardsToPxDepth(1) // backpedal lento
      const targetY = zoneCenterY

      const dirY = normalize({ x: 0, y: targetY - def.y })
      const speed = def.maxSpeed * FIELD.pxPerYard * dt * 0.3
      def.x += yardsToPxDepth(0.3) * dt // drift pra frente (backpedal visual)
      def.y += dirY.y * speed
    } else {
      // Underneath zones driftam pro centro da zona
      const dirY = normalize({ x: 0, y: zoneCenterY - def.y })
      const speed = def.maxSpeed * FIELD.pxPerYard * dt * 0.35
      def.y += dirY.y * speed
    }
  }
}

// --- Blitz ---
function updateBlitz(def, qb, dt, mult) {
  if (!qb) return
  const dir = normalize({ x: qb.x - def.x, y: qb.y - def.y })
  const speed = def.maxSpeed * FIELD.pxPerYard * dt * mult * 1.1
  def.x += dir.x * speed
  def.y += dir.y * speed
}

// --- Centerfield (safety profundo) ---
function updateCenterfield(def, ball, qb, receivers, dt, mult) {
  // Bola no ar: correr pro ponto da bola
  if (ball && ball.progress !== undefined && ball.progress < 1) {
    const dir = normalize({ x: ball.targetX - def.x, y: ball.targetY - def.y })
    const speed = def.maxSpeed * FIELD.pxPerYard * dt * mult * 0.85
    def.x += dir.x * speed
    def.y += dir.y * speed
    return
  }

  // Runner com bola: perseguir
  const runner = receivers.find(r => r.hasBall)
  if (runner) {
    const dir = normalize({ x: runner.x - def.x, y: runner.y - def.y })
    const speed = def.maxSpeed * FIELD.pxPerYard * dt * mult
    def.x += dir.x * speed
    def.y += dir.y * speed
    return
  }

  // Default: posicionar entre o receiver mais profundo e o centro do campo
  if (receivers.length > 0) {
    let deepest = receivers[0]
    for (const r of receivers) {
      if (r.x > deepest.x) deepest = r
    }

    const targetX = deepest.x + yardsToPxDepth(5)
    const centerY = FIELD.totalY + FIELD.totalHeight / 2
    const targetY = (deepest.y + centerY) / 2

    const dir = normalize({ x: targetX - def.x, y: targetY - def.y })
    const speed = def.maxSpeed * FIELD.pxPerYard * dt * mult * 0.5
    def.x += dir.x * speed
    def.y += dir.y * speed
  }
}

// --- Perseguicao (pos-catch/scramble) ---
function updatePursue(def, ball, dt, mult) {
  if (!ball) return
  const dir = normalize({ x: ball.x - def.x, y: ball.y - def.y })
  const speed = def.maxSpeed * FIELD.pxPerYard * dt * mult * 0.65
  def.x += dir.x * speed
  def.y += dir.y * speed
}

// ========================
// CHECKS
// ========================

export function checkInterception(defender, ballPos, catchRadius) {
  return distance(defender, ballPos) < catchRadius
}

export function checkTackle(defender, receiver) {
  const tackleRange = defender.radius + receiver.radius
  if (distance(defender, receiver) >= tackleRange * 0.8) return false

  // TKL vs BKT = chance de break tackle
  const tkl = defender.stats?.tkl || 75
  const bkt = receiver.stats?.bkt || 60
  // TKL 99 vs BKT 60 = ~95% tackle. TKL 60 vs BKT 95 = ~40% tackle
  const tackleChance = 0.5 + (tkl - bkt) * 0.012
  const clamped = Math.max(0.3, Math.min(0.98, tackleChance))

  return Math.random() < clamped
}

export function checkSack(defenders, qb) {
  for (const def of defenders) {
    if (def.state === 'blitzing' || def.role === 'dl') {
      const sackRange = def.radius + qb.radius
      if (distance(def, qb) < sackRange * 0.9) {
        return true
      }
    }
  }
  return false
}
