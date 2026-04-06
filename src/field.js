// === Renderizacao do campo de futebol americano (visual melhorado) ===

const LINE_COLOR = '#ffffff'
const ENDZONE_HOME = '#1a3a6b'
const ENDZONE_AWAY = '#6b1a1a'

// Imagem do campo do time selecionado
let fieldImage = null
let fieldImageLoaded = false

export function setFieldImage(teamSlug) {
  if (!teamSlug) {
    fieldImage = null
    fieldImageLoaded = false
    return
  }
  fieldImage = new Image()
  fieldImageLoaded = false
  fieldImage.onload = () => { fieldImageLoaded = true }
  fieldImage.onerror = () => { fieldImage = null }
  fieldImage.src = `./assets/retrobowl/fields/${teamSlug}.png`
}

export const FIELD = {
  yardsTotal: 100,
  yardsEndzone: 10,
  pxPerYard: 0,
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  endzoneSize: 0,
  totalX: 0,
  totalY: 0,
  totalWidth: 0,
  totalHeight: 0,
}

export function resizeField(canvasWidth, canvasHeight) {
  // Campo estilo Retro Bowl: baseado na ALTURA da tela
  // A imagem do campo tem aspect ratio ~4.83:1 (achatado de proposito)
  // Na imagem: 10px = 1 yard horizontal, campo jogavel tem 230px de altura
  // Ratio vertical: 230px / 53.3 yards = 4.32 px/yard vertical
  // Ratio horizontal: 10 px/yard
  // O campo na imagem eh 2.3x mais largo que alto por yard

  const padding = 10
  const availableHeight = canvasHeight - padding * 2

  // pxPerYard eh baseado na horizontal (direcao das jogadas)
  // A altura do campo usa um ratio diferente (achatado)
  // Fator de achatamento: na imagem, a altura tem 230px pra 53.3 yards,
  // enquanto a largura tem 1200px pra 120 yards
  // Ratio: (230/53.3) / (1200/120) = 4.32 / 10 = 0.432
  const flattenRatio = 0.432

  // Fazer a altura do campo caber na tela
  // fieldHeight = availableHeight
  // fieldHeight = 53.3 * pxPerYard * flattenRatio
  // pxPerYard = availableHeight / (53.3 * flattenRatio)
  FIELD.pxPerYard = availableHeight / (53.3 * flattenRatio)

  const fieldWidth = 120 * FIELD.pxPerYard
  const fieldHeight = availableHeight

  FIELD.endzoneSize = FIELD.pxPerYard * 10

  // Centralizar verticalmente, horizontalmente o campo se extende alem da tela
  FIELD.totalX = (canvasWidth - fieldWidth) / 2
  FIELD.totalY = (canvasHeight - fieldHeight) / 2
  FIELD.totalWidth = fieldWidth
  FIELD.totalHeight = fieldHeight

  FIELD.x = FIELD.totalX + FIELD.endzoneSize
  FIELD.y = FIELD.totalY
  FIELD.width = fieldWidth - FIELD.endzoneSize * 2
  FIELD.height = fieldHeight
}

export function yardToX(yard) {
  return FIELD.x + (yard / 100) * FIELD.width
}

export function lateralToY(lateral) {
  return FIELD.y + (lateral / 53.3) * FIELD.height
}

export function xToYard(px) {
  return ((px - FIELD.x) / FIELD.width) * 100
}

export function drawField(ctx) {
  // Se tem imagem do time, desenhar ela como background
  if (fieldImage && fieldImageLoaded) {
    // Dados medidos da imagem do campo:
    //   Yard 0 (endzone esq): x≈57, Yard 120 (endzone dir): x≈1257
    //   Sideline top: y≈12, Sideline bottom: y≈242
    //   Campo jogavel: 1200px x 230px na imagem
    //   10 px/yard horizontal na imagem
    const imgFieldLeft = 57    // x da endzone esquerda na imagem
    const imgFieldTop = 12     // y da sideline superior
    const imgFieldW = 1200     // 120 yards em pixels na imagem
    const imgFieldH = 230      // altura do campo na imagem

    // Escalar pra alinhar com as coordenadas do jogo
    const scaleX = FIELD.totalWidth / imgFieldW
    const scaleY = FIELD.totalHeight / imgFieldH

    const drawX = FIELD.totalX - imgFieldLeft * scaleX
    const drawY = FIELD.totalY - imgFieldTop * scaleY
    const drawW = fieldImage.width * scaleX
    const drawH = fieldImage.height * scaleY

    ctx.drawImage(fieldImage, drawX, drawY, drawW, drawH)
    return
  }

  // Fallback: campo procedural
  // Fundo com faixas de grama (gradiente sutil)
  for (let i = 0; i < 20; i++) {
    const yardStart = i * 5
    const x = yardToX(yardStart)
    const w = (5 / 100) * FIELD.width

    const brightness = i % 2 === 0 ? 1 : 0.92
    const gradient = ctx.createLinearGradient(x, FIELD.y, x, FIELD.y + FIELD.height)
    gradient.addColorStop(0, `rgba(45, ${Math.floor(138 * brightness)}, 78, 1)`)
    gradient.addColorStop(0.5, `rgba(50, ${Math.floor(148 * brightness)}, 85, 1)`)
    gradient.addColorStop(1, `rgba(40, ${Math.floor(130 * brightness)}, 70, 1)`)

    ctx.fillStyle = gradient
    ctx.fillRect(x, FIELD.y, w + 1, FIELD.height) // +1 evita gaps
  }

  // Textura de grama (linhas verticais sutis)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.015)'
  ctx.lineWidth = 1
  const step = FIELD.pxPerYard * 0.5
  for (let gx = FIELD.x; gx < FIELD.x + FIELD.width; gx += step) {
    ctx.beginPath()
    ctx.moveTo(gx, FIELD.y)
    ctx.lineTo(gx, FIELD.y + FIELD.height)
    ctx.stroke()
  }

  // End zones com gradiente
  const ezGradientLeft = ctx.createLinearGradient(
    FIELD.totalX, FIELD.totalY,
    FIELD.totalX + FIELD.endzoneSize, FIELD.totalY
  )
  ezGradientLeft.addColorStop(0, '#142d5c')
  ezGradientLeft.addColorStop(1, '#1a3a6b')
  ctx.fillStyle = ezGradientLeft
  ctx.fillRect(FIELD.totalX, FIELD.totalY, FIELD.endzoneSize, FIELD.totalHeight)

  const ezGradientRight = ctx.createLinearGradient(
    FIELD.totalX + FIELD.totalWidth - FIELD.endzoneSize, FIELD.totalY,
    FIELD.totalX + FIELD.totalWidth, FIELD.totalY
  )
  ezGradientRight.addColorStop(0, '#6b1a1a')
  ezGradientRight.addColorStop(1, '#5c1414')
  ctx.fillStyle = ezGradientRight
  ctx.fillRect(
    FIELD.totalX + FIELD.totalWidth - FIELD.endzoneSize,
    FIELD.totalY,
    FIELD.endzoneSize,
    FIELD.totalHeight
  )

  // Texto das end zones
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'
  ctx.font = `bold ${FIELD.endzoneSize * 0.45}px monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.save()
  ctx.translate(
    FIELD.totalX + FIELD.endzoneSize / 2,
    FIELD.totalY + FIELD.totalHeight / 2
  )
  ctx.rotate(-Math.PI / 2)
  ctx.fillText('SPIRAL', 0, 0)
  ctx.restore()

  ctx.save()
  ctx.translate(
    FIELD.totalX + FIELD.totalWidth - FIELD.endzoneSize / 2,
    FIELD.totalY + FIELD.totalHeight / 2
  )
  ctx.rotate(Math.PI / 2)
  ctx.fillText('SPIRAL', 0, 0)
  ctx.restore()

  // Yard lines (a cada 10)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'
  ctx.lineWidth = 2

  for (let yard = 0; yard <= 100; yard += 10) {
    const x = yardToX(yard)

    ctx.beginPath()
    ctx.moveTo(x, FIELD.y)
    ctx.lineTo(x, FIELD.y + FIELD.height)
    ctx.stroke()

    if (yard > 0 && yard < 100) {
      const displayNum = yard <= 50 ? yard : 100 - yard

      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
      ctx.font = `bold ${FIELD.pxPerYard * 3}px monospace`
      ctx.textAlign = 'center'

      ctx.textBaseline = 'top'
      ctx.fillText(displayNum.toString(), x, FIELD.y + FIELD.pxPerYard * 2)

      ctx.textBaseline = 'bottom'
      ctx.fillText(displayNum.toString(), x, FIELD.y + FIELD.height - FIELD.pxPerYard * 2)
    }
  }

  // Linhas de 5 yards
  ctx.lineWidth = 1
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'

  for (let yard = 5; yard < 100; yard += 10) {
    const x = yardToX(yard)
    ctx.beginPath()
    ctx.moveTo(x, FIELD.y)
    ctx.lineTo(x, FIELD.y + FIELD.height)
    ctx.stroke()
  }

  // Hash marks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'
  const hashTop = FIELD.y + FIELD.height * 0.33
  const hashBottom = FIELD.y + FIELD.height * 0.67
  const hashLen = FIELD.pxPerYard * 0.5

  for (let yard = 1; yard < 100; yard++) {
    if (yard % 5 === 0) continue
    const x = yardToX(yard)

    ctx.beginPath()
    ctx.moveTo(x, hashTop - hashLen)
    ctx.lineTo(x, hashTop + hashLen)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(x, hashBottom - hashLen)
    ctx.lineTo(x, hashBottom + hashLen)
    ctx.stroke()
  }

  // Borda do campo (glow sutil)
  ctx.shadowColor = 'rgba(255, 255, 255, 0.3)'
  ctx.shadowBlur = 6
  ctx.strokeStyle = LINE_COLOR
  ctx.lineWidth = 3
  ctx.strokeRect(FIELD.totalX, FIELD.totalY, FIELD.totalWidth, FIELD.totalHeight)
  ctx.shadowBlur = 0
}
