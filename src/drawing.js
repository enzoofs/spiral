// === Sistema de desenho de rotas com o mouse ===

import { simplifyPath, smoothPath, distance } from './utils.js'
import { FIELD } from './field.js'

export class DrawingSystem {
  constructor(canvas) {
    this.canvas = canvas
    this.isDrawing = false
    this.currentPoints = []
    this.selectedPlayer = null

    this._onMouseDown = this._onMouseDown.bind(this)
    this._onMouseMove = this._onMouseMove.bind(this)
    this._onMouseUp = this._onMouseUp.bind(this)
  }

  // Callback que o game seta — recebe (x, y) e retorna o jogador clicado (ou null)
  onPlayerHitTest = null

  // Callback quando uma rota eh finalizada — recebe (player, route)
  onRouteComplete = null

  // Callback pra converter coordenadas de tela pra mundo (camera)
  screenToWorld = null

  enable() {
    this.canvas.addEventListener('mousedown', this._onMouseDown)
    this.canvas.addEventListener('mousemove', this._onMouseMove)
    this.canvas.addEventListener('mouseup', this._onMouseUp)
    this.canvas.style.cursor = 'crosshair'
  }

  disable() {
    this.canvas.removeEventListener('mousedown', this._onMouseDown)
    this.canvas.removeEventListener('mousemove', this._onMouseMove)
    this.canvas.removeEventListener('mouseup', this._onMouseUp)
    this.isDrawing = false
    this.selectedPlayer = null
    this.canvas.style.cursor = 'default'
  }

  _getMousePos(e) {
    const rect = this.canvas.getBoundingClientRect()
    const screenX = e.clientX - rect.left
    const screenY = e.clientY - rect.top
    // Converter pra coordenadas do mundo (camera)
    if (this.screenToWorld) {
      return this.screenToWorld(screenX, screenY)
    }
    return { x: screenX, y: screenY }
  }

  _onMouseDown(e) {
    const pos = this._getMousePos(e)

    // Testa se clicou em algum jogador ofensivo
    if (this.onPlayerHitTest) {
      const player = this.onPlayerHitTest(pos.x, pos.y)

      if (player) {
        this.selectedPlayer = player
        this.isDrawing = true
        this.currentPoints = [{ x: player.x, y: player.y }]
        player.isSelected = true
        return
      }
    }
  }

  _onMouseMove(e) {
    if (!this.isDrawing) return

    const pos = this._getMousePos(e)

    // So aceitar pontos dentro do campo
    if (
      pos.x < FIELD.totalX ||
      pos.x > FIELD.totalX + FIELD.totalWidth ||
      pos.y < FIELD.totalY ||
      pos.y > FIELD.totalY + FIELD.totalHeight
    ) {
      return
    }

    // Adicionar ponto se tem distancia minima do ultimo
    const lastPoint = this.currentPoints[this.currentPoints.length - 1]
    if (distance(lastPoint, pos) >= 3) {
      this.currentPoints.push(pos)
    }
  }

  _onMouseUp(_e) {
    if (!this.isDrawing || !this.selectedPlayer) return

    this.isDrawing = false

    // Processar a rota: simplificar e suavizar
    if (this.currentPoints.length >= 2) {
      const simplified = simplifyPath(this.currentPoints, 5)
      const smoothed = smoothPath(simplified, 2)

      // Clampar rota dentro do campo
      const margin = FIELD.pxPerYard * 0.432 * 8
      this.selectedPlayer.route = smoothed.map(p => ({
        x: Math.max(FIELD.totalX, Math.min(FIELD.totalX + FIELD.totalWidth, p.x)),
        y: Math.max(FIELD.totalY + margin, Math.min(FIELD.totalY + FIELD.totalHeight - margin, p.y)),
      }))
      this.selectedPlayer.hasRoute = true

      if (this.onRouteComplete) {
        this.onRouteComplete(this.selectedPlayer, smoothed)
      }
    }

    this.selectedPlayer.isSelected = false
    this.selectedPlayer = null
    this.currentPoints = []
  }

  // Desenhar rota sendo desenhada em tempo real
  drawCurrentPath(ctx) {
    if (!this.isDrawing || this.currentPoints.length < 2) return

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
    ctx.lineWidth = 3
    ctx.setLineDash([6, 3])

    ctx.beginPath()
    ctx.moveTo(this.currentPoints[0].x, this.currentPoints[0].y)

    for (let i = 1; i < this.currentPoints.length; i++) {
      ctx.lineTo(this.currentPoints[i].x, this.currentPoints[i].y)
    }
    ctx.stroke()
    ctx.setLineDash([])
  }
}
