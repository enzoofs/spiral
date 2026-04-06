// === Sistema de input (teclado + mouse) ===

export class Input {
  constructor() {
    this.keys = {}
    this.justPressed = {}

    this._onKeyDown = this._onKeyDown.bind(this)
    this._onKeyUp = this._onKeyUp.bind(this)

    window.addEventListener('keydown', this._onKeyDown)
    window.addEventListener('keyup', this._onKeyUp)
  }

  _onKeyDown(e) {
    const key = e.key.toLowerCase()
    if (!this.keys[key]) {
      this.justPressed[key] = true
    }
    this.keys[key] = true
  }

  _onKeyUp(e) {
    const key = e.key.toLowerCase()
    this.keys[key] = false
  }

  // Verificar se tecla esta pressionada
  isDown(key) {
    return !!this.keys[key.toLowerCase()]
  }

  // Verificar se tecla foi pressionada neste frame (e consumir)
  wasPressed(key) {
    const k = key.toLowerCase()
    if (this.justPressed[k]) {
      this.justPressed[k] = false
      return true
    }
    return false
  }

  // Limpar justPressed no fim do frame
  endFrame() {
    this.justPressed = {}
  }

  // Pegar direcao WASD como vetor normalizado
  getMovement() {
    let x = 0
    let y = 0

    if (this.isDown('w') || this.isDown('arrowup')) y -= 1
    if (this.isDown('s') || this.isDown('arrowdown')) y += 1
    if (this.isDown('a') || this.isDown('arrowleft')) x -= 1
    if (this.isDown('d') || this.isDown('arrowright')) x += 1

    // Normalizar pra diagonal nao ser mais rapida
    const len = Math.sqrt(x * x + y * y)
    if (len > 0) {
      x /= len
      y /= len
    }

    return { x, y }
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown)
    window.removeEventListener('keyup', this._onKeyUp)
  }
}
