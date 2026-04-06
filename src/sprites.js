// === Sistema de sprites animadas ===

// Pre-processa cada frame: extrai do sheet, detecta bounds reais do conteudo,
// e salva como imagem individual ja recortada.
export class SpriteSheet {
  constructor(imageSrc, cols, rows, frameCount = null, hasBlackBg = false) {
    this.image = new Image()
    this.loaded = false
    this.cols = cols
    this.rows = rows
    this.frameCount = frameCount || cols * rows
    this.frameWidth = 0
    this.frameHeight = 0
    this.hasBlackBg = hasBlackBg

    // Frames pre-processados: cada um tem { canvas, left, top, contentW, contentH }
    this.frames = []

    this.image.onload = () => {
      this.frameWidth = Math.floor(this.image.width / this.cols)
      this.frameHeight = Math.floor(this.image.height / this.rows)
      this._preprocessFrames()
      this.loaded = true
    }

    this.image.src = imageSrc
  }

  // Extrair cada frame e detectar a area real com pixels visiveis
  _preprocessFrames() {
    const tmpCanvas = document.createElement('canvas')
    const tmpCtx = tmpCanvas.getContext('2d')
    tmpCanvas.width = this.frameWidth
    tmpCanvas.height = this.frameHeight

    for (let i = 0; i < this.frameCount; i++) {
      const col = i % this.cols
      const row = Math.floor(i / this.cols)
      const sx = col * this.frameWidth
      const sy = row * this.frameHeight

      tmpCtx.clearRect(0, 0, this.frameWidth, this.frameHeight)
      tmpCtx.drawImage(
        this.image,
        sx, sy, this.frameWidth, this.frameHeight,
        0, 0, this.frameWidth, this.frameHeight
      )

      // Remover fundo preto so nas sprites que realmente tem fundo preto
      const imageData = tmpCtx.getImageData(0, 0, this.frameWidth, this.frameHeight)
      if (this.hasBlackBg) {
        this._removeBlackBackground(imageData)
        tmpCtx.putImageData(imageData, 0, 0)
      }

      const bounds = this._findContentBounds(imageData)

      if (!bounds) {
        this.frames.push(null)
        continue
      }

      const cw = bounds.right - bounds.left + 1
      const ch = bounds.bottom - bounds.top + 1
      const frameCanvas = document.createElement('canvas')
      frameCanvas.width = cw
      frameCanvas.height = ch
      const frameCtx = frameCanvas.getContext('2d')
      frameCtx.drawImage(tmpCanvas, bounds.left, bounds.top, cw, ch, 0, 0, cw, ch)

      this.frames.push({
        canvas: frameCanvas,
        left: bounds.left,
        top: bounds.top,
        contentW: cw,
        contentH: ch,
      })
    }
  }

  _removeBlackBackground(imageData) {
    const { data } = imageData
    const threshold = 30
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2]
      if (r < threshold && g < threshold && b < threshold) {
        data[i + 3] = 0
      }
    }
  }

  _findContentBounds(imageData) {
    const { width, height, data } = imageData
    let top = height, bottom = 0, left = width, right = 0
    let found = false

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = data[(y * width + x) * 4 + 3]
        if (alpha > 10) {
          found = true
          if (y < top) top = y
          if (y > bottom) bottom = y
          if (x < left) left = x
          if (x > right) right = x
        }
      }
    }

    return found ? { top, bottom, left, right } : null
  }

  // Desenhar um frame — x, y = CENTRO INFERIOR (pes)
  drawFrame(ctx, frame, x, y, width, height, flipX = false) {
    if (!this.loaded) return
    const frameData = this.frames[frame]
    if (!frameData) return

    const sx = width / this.frameWidth
    const sy = height / this.frameHeight
    const dw = frameData.contentW * sx
    const dh = frameData.contentH * sy
    const dx = (x - width / 2) + frameData.left * sx
    const dy = (y - height) + frameData.top * sy

    ctx.save()
    if (flipX) {
      ctx.translate(x, 0)
      ctx.scale(-1, 1)
      ctx.translate(-x, 0)
    }
    ctx.drawImage(frameData.canvas, dx, dy, dw, dh)
    ctx.restore()
  }

  // Desenhar ancorado no CENTRO (pra bola)
  drawFrameCentered(ctx, frame, x, y, width, height, rotation = 0) {
    if (!this.loaded) return
    const frameData = this.frames[frame]
    if (!frameData) return

    ctx.save()
    ctx.translate(x, y)
    if (rotation) ctx.rotate(rotation)
    ctx.drawImage(frameData.canvas, -width / 2, -height / 2, width, height)
    ctx.restore()
  }
}

// Animacao: cicla frames automaticamente
export class SpriteAnimation {
  constructor(spriteSheet, startFrame, endFrame, fps = 12) {
    this.sheet = spriteSheet
    this.startFrame = startFrame
    this.endFrame = endFrame
    this.fps = fps
    this.currentFrame = startFrame
    this.timer = 0
    this.loop = true
    this.finished = false
  }

  update(dt) {
    if (this.finished && !this.loop) return
    this.timer += dt
    const frameDuration = 1 / this.fps
    if (this.timer >= frameDuration) {
      this.timer -= frameDuration
      this.currentFrame++
      if (this.currentFrame > this.endFrame) {
        if (this.loop) {
          this.currentFrame = this.startFrame
        } else {
          this.currentFrame = this.endFrame
          this.finished = true
        }
      }
    }
  }

  draw(ctx, x, y, width, height, flipX = false) {
    this.sheet.drawFrame(ctx, this.currentFrame, x, y, width, height, flipX)
  }

  drawCentered(ctx, x, y, width, height, rotation = 0) {
    this.sheet.drawFrameCentered(ctx, this.currentFrame, x, y, width, height, rotation)
  }

  reset() {
    this.currentFrame = this.startFrame
    this.timer = 0
    this.finished = false
  }
}

// Gerenciador de sprites
export class SpriteManager {
  constructor(basePath) {
    this.basePath = basePath
    this.sheets = {}
    this.ready = false
    this._loadCount = 0
    this._totalCount = 0
    this._tintCanvas = document.createElement('canvas')
    this._tintCtx = this._tintCanvas.getContext('2d')
  }

  loadAll(offenseTeam = 'ravens', defenseTeam = 'chiefs') {
    // Reset state pra recarregar
    this.sheets = {}
    this.ready = false
    this._loadCount = 0
    this._totalCount = 0

    const offPath = `retrobowl/teams/${offenseTeam}`
    const defPath = `retrobowl/teams/${defenseTeam}`

    // Sprite definitions: prefixo 'off_' = offense, 'def_' = defense
    const spriteList = {
      // Offense (time do jogador)
      run:              { file: `${offPath}/run.png`,              cols: 6, rows: 1 },
      runBall:          { file: `${offPath}/run_ball.png`,         cols: 6, rows: 1 },
      stand:            { file: `${offPath}/stand.png`,            cols: 3, rows: 1 },
      standBall:        { file: `${offPath}/stand_ball.png`,       cols: 3, rows: 1 },
      qbWalk:           { file: `${offPath}/qb_walk.png`,          cols: 2, rows: 1 },
      qbAim:            { file: `${offPath}/qb_aim.png`,           cols: 7, rows: 1 },
      qbThrow:          { file: `${offPath}/qb_throw.png`,         cols: 1, rows: 1 },
      qbSlide:          { file: `${offPath}/qb_slide.png`,         cols: 7, rows: 1 },
      handoff:          { file: `${offPath}/handoff.png`,          cols: 2, rows: 1 },
      jumpCatch:        { file: `${offPath}/jump_catch.png`,       cols: 5, rows: 1 },
      jumpCatchBall:    { file: `${offPath}/jump_catch_ball.png`,  cols: 5, rows: 1 },
      stiffArm:         { file: `${offPath}/stiff_arm.png`,        cols: 6, rows: 1 },
      celebrate:        { file: `${offPath}/celebrate.png`,        cols: 2, rows: 1 },
      // Defense (time oponente)
      defRun:           { file: `${defPath}/run.png`,              cols: 6, rows: 1 },
      defStand:         { file: `${defPath}/stand.png`,            cols: 3, rows: 1 },
      defJockey:        { file: `${defPath}/jockey.png`,           cols: 4, rows: 1 },
      // Bola
      ballSpiral:       { file: 'ball_spiral.png',                 cols: 6, rows: 8, blackBg: true },
    }

    const sprites = spriteList

    this._totalCount = Object.keys(sprites).length

    for (const [key, config] of Object.entries(sprites)) {
      const sheet = new SpriteSheet(
        `${this.basePath}/${config.file}`,
        config.cols, config.rows, null, config.blackBg
      )

      const origOnload = sheet.image.onload
      sheet.image.onload = () => {
        origOnload.call(sheet)
        this._loadCount++
        if (this._loadCount >= this._totalCount) this.ready = true
      }
      sheet.image.onerror = () => {
        console.warn(`Sprite nao encontrada: ${config.file}`)
        this._loadCount++
        if (this._loadCount >= this._totalCount) this.ready = true
      }

      this.sheets[key] = sheet
    }
  }

  get(name) { return this.sheets[name] || null }

  createAnimation(sheetName, startFrame = 0, endFrame = -1, fps = 12) {
    const sheet = this.sheets[sheetName]
    if (!sheet || !sheet.loaded) return null
    const end = endFrame === -1 ? sheet.frameCount - 1 : endFrame
    return new SpriteAnimation(sheet, startFrame, end, fps)
  }

  drawTinted(ctx, sheet, frame, x, y, width, height, flipX, tintColor, tintAmount) {
    if (!sheet || !sheet.loaded) return
    const frameData = sheet.frames[frame]
    if (!frameData) return

    const tc = this._tintCanvas
    const tctx = this._tintCtx
    tc.width = frameData.canvas.width
    tc.height = frameData.canvas.height

    // 1. Desenhar sprite original
    tctx.clearRect(0, 0, tc.width, tc.height)
    tctx.drawImage(frameData.canvas, 0, 0)

    // 2. Tint simples sobre o sprite (source-atop preserva transparencia)
    tctx.globalCompositeOperation = 'source-atop'
    tctx.fillStyle = tintColor
    tctx.globalAlpha = tintAmount
    tctx.fillRect(0, 0, tc.width, tc.height)
    tctx.globalAlpha = 1
    tctx.globalCompositeOperation = 'source-over'

    const sx = width / sheet.frameWidth
    const sy = height / sheet.frameHeight
    const dw = frameData.contentW * sx
    const dh = frameData.contentH * sy
    const dx = (x - width / 2) + frameData.left * sx
    const dy = (y - height) + frameData.top * sy

    ctx.save()
    if (flipX) {
      ctx.translate(x, 0)
      ctx.scale(-1, 1)
      ctx.translate(-x, 0)
    }
    ctx.drawImage(tc, dx, dy, dw, dh)
    ctx.restore()
  }
}
