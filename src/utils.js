// === Utilidades gerais do jogo ===

// Distancia entre dois pontos
export function distance(a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return Math.sqrt(dx * dx + dy * dy)
}

// Interpolar entre dois pontos (t = 0 a 1)
export function lerp(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  }
}

// Angulo entre dois pontos (em radianos)
export function angle(from, to) {
  return Math.atan2(to.y - from.y, to.x - from.x)
}

// Limitar valor entre min e max
export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

// Simplificar path removendo pontos muito proximos
// (versao simples do simplify.js — remove pontos redundantes)
export function simplifyPath(points, tolerance = 3) {
  if (points.length < 3) return [...points]

  const result = [points[0]]

  for (let i = 1; i < points.length - 1; i++) {
    const prev = result[result.length - 1]
    const curr = points[i]

    if (distance(prev, curr) >= tolerance) {
      result.push(curr)
    }
  }

  // Sempre manter o ultimo ponto
  result.push(points[points.length - 1])
  return result
}

// Suavizar path com curvas (Chaikin's algorithm)
export function smoothPath(points, iterations = 2) {
  if (points.length < 3) return [...points]

  let current = [...points]

  for (let iter = 0; iter < iterations; iter++) {
    const smoothed = [current[0]] // manter primeiro ponto

    for (let i = 0; i < current.length - 1; i++) {
      const p0 = current[i]
      const p1 = current[i + 1]

      smoothed.push({
        x: p0.x * 0.75 + p1.x * 0.25,
        y: p0.y * 0.75 + p1.y * 0.25,
      })
      smoothed.push({
        x: p0.x * 0.25 + p1.x * 0.75,
        y: p0.y * 0.25 + p1.y * 0.75,
      })
    }

    smoothed.push(current[current.length - 1]) // manter ultimo ponto
    current = smoothed
  }

  return current
}

// Normalizar vetor
export function normalize(vec) {
  const len = Math.sqrt(vec.x * vec.x + vec.y * vec.y)
  if (len === 0) return { x: 0, y: 0 }
  return { x: vec.x / len, y: vec.y / len }
}
