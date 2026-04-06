// === Game loop principal — Spiral Playmaker (v2) ===

import { drawField, resizeField, FIELD, yardToX, lateralToY, xToYard, setFieldImage } from './field.js'
import { Player } from './player.js'
import { DrawingSystem } from './drawing.js'
import { Simulation, SIM_STATE } from './simulation.js'
import { Input } from './input.js'
import { Effects } from './effects.js'
import { Audio } from './audio.js'
import { OFFENSIVE_FORMATIONS, DEFENSIVE_SCHEMES, PRESET_ROUTES, PRESET_PLAYS } from './formations.js'
import { distance, smoothPath, simplifyPath } from './utils.js'
import { SpriteManager } from './sprites.js'

const GAME_STATE = {
  TITLE: 'title',           // tela inicial com instrucoes
  MENU: 'menu',             // selecao de time
  FORMATION: 'formation',   // escolhendo formacao
  DRAWING: 'drawing',
  SIMULATING: 'simulating',
  WAITING: 'waiting',
  KICK: 'kick',
  STATS: 'stats',
}

class Game {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    // Pixel art crispy — sem blur no upscale
    this.ctx.imageSmoothingEnabled = false

    // Sistemas
    this.input = new Input()
    this.effects = new Effects()
    this.audio = new Audio()

    // Sprites
    this.sprites = new SpriteManager('./assets')
    // Sprites carregados no _startGame com os times corretos
    this.sprites.loadAll('ravens', 'chiefs')

    // Drawing system
    this.drawing = new DrawingSystem(canvas)
    this.drawing.onPlayerHitTest = (x, y) => this._hitTestOffense(x, y)
    this.drawing.onRouteComplete = () => this._checkAllRoutesDrawn()
    this.drawing.screenToWorld = (sx, sy) => this._screenToWorld(sx, sy)

    // Simulacao
    this.sim = new Simulation(this.effects, this.audio)
    this.sim.onPlayEnd = (result, yards) => this._onPlayEnd(result, yards)

    // Jogadores
    this.offense = []
    this.defense = []

    // Estado
    this.state = GAME_STATE.TITLE
    this.lastTime = 0
    this.time = 0

    // Placar e downs
    this.score = 0
    this.opponentScore = 0
    this.down = 1
    this.yardsToGo = 10
    this.ballPosition = 25
    this.driveStartYard = 25

    // Jogo
    this.quarter = 1
    this.gameClockTotal = 90  // 1.5 min por quarter (arcade)
    this.gameClock = this.gameClockTotal
    this.playsRun = 0

    // Extra point / kick mini-game
    this.kickBarPos = 0        // posicao da barra (-1 a 1)
    this.kickBarSpeed = 3      // velocidade de oscilacao
    this.kickBarDirection = 1  // direcao do movimento
    this.kickResult = null     // resultado do chute ('good' ou 'no_good')
    this.kickTimer = 0         // timer pra mostrar resultado

    // Historico de jogadas pra defesa adaptativa
    this.playHistory = []

    // Log de cada jogada (pra stats por jogada)
    this.playLog = []

    // Formacao selecionada
    this.currentFormation = 'shotgun'
    this.formationKeys = Object.keys(OFFENSIVE_FORMATIONS)
    this.formationIndex = 0

    // Defesa escolhida pelo jogador ('random' = IA escolhe)
    this.chosenDefense = 'random'
    this.defenseOptions = ['random', 'cover1', 'cover2', 'cover3', 'cover4', 'man', 'blitz', 'tampa2']
    this.defenseIndex = 0

    // Times (cores extraidas dos sprites reais do Retro Bowl)
    this.teams = [
      { name: 'Ravens', slug: 'baltimore-ravens', color: '#28204b' },
      { name: 'Bills', slug: 'buffalo-bills', color: '#2c367f' },
      { name: 'Dolphins', slug: 'miami-dolphins', color: '#0e8e96' },
      { name: 'Patriots', slug: 'new-england-patriots', color: '#2e4861' },
      { name: 'Jets', slug: 'new-york-jets', color: '#185944' },
      { name: 'Bengals', slug: 'cincinnati-bengals', color: '#ed5926' },
      { name: 'Browns', slug: 'cleveland-browns', color: '#ef420c' },
      { name: 'Steelers', slug: 'pittsburgh-steelers', color: '#9e9e9e' },
      { name: 'Texans', slug: 'houston-texans', color: '#768691' },
      { name: 'Colts', slug: 'indianapolis-colts', color: '#0f3c6d' },
      { name: 'Jaguars', slug: 'jacksonville-jaguars', color: '#096885' },
      { name: 'Titans', slug: 'tennessee-titans', color: '#274665' },
      { name: 'Broncos', slug: 'denver-broncos', color: '#8f3d24' },
      { name: 'Chiefs', slug: 'kansas-city-chiefs', color: '#d91f3b' },
      { name: 'Raiders', slug: 'las-vegas-raiders', color: '#9da3a6' },
      { name: 'Chargers', slug: 'los-angeles-chargers', color: '#113c88' },
      { name: 'Bears', slug: 'chicago-bears', color: '#cd6034' },
      { name: 'Lions', slug: 'detroit-lions', color: '#5391b3' },
      { name: 'Packers', slug: 'green-bay-packers', color: '#2f433e' },
      { name: 'Vikings', slug: 'minnesota-vikings', color: '#512c81' },
      { name: 'Cowboys', slug: 'dallas-cowboys', color: '#8f9db2' },
      { name: 'Giants', slug: 'new-york-giants', color: '#242863' },
      { name: 'Eagles', slug: 'philadelphia-eagles', color: '#0a4d56' },
      { name: 'Commanders', slug: 'washington-commanders', color: '#5b1a1a' },
      { name: 'Falcons', slug: 'atlanta-falcons', color: '#a35562' },
      { name: 'Panthers', slug: 'carolina-panthers', color: '#76a1bc' },
      { name: 'Saints', slug: 'new-orleans-saints', color: '#c7b58f' },
      { name: 'Buccaneers', slug: 'tampa-bay-buccaneers', color: '#712a33' },
      { name: 'Cardinals', slug: 'arizona-cardinals', color: '#932943' },
      { name: 'Rams', slug: 'los-angeles-rams', color: '#083991' },
      { name: '49ers', slug: 'san-francisco-49ers', color: '#a71010' },
      { name: 'Seahawks', slug: 'seattle-seahawks', color: '#163b45' },
    ]
    this.selectedTeam = 0  // Ravens
    this.opponentTeam = 13  // Chiefs

    // Menu hover
    this.menuHover = false

    // Tab do formation picker: 'formations', 'pass', 'run'
    this.playbookTab = 'formations'

    // Preset routes
    this.presetRouteKeys = Object.keys(PRESET_ROUTES)
    this.showPresetMenu = false
    this.presetTarget = null

    // Preset plays (jogadas completas)
    this.presetPlayKeys = Object.keys(PRESET_PLAYS)
    this.selectedPresetPlay = null // key da jogada selecionada
    this.currentRunPlay = null     // key da jogada de corrida ativa

    // Camera
    this.cam = {
      x: 0,          // centro da camera (em pixels do campo)
      y: 0,
      zoom: 1,       // 1 = campo inteiro, 1.8 = zoom na acao
      targetX: 0,
      targetY: 0,
      targetZoom: 1,
      lerpSpeed: 3,  // velocidade da interpolacao
    }

    // OL routes toggle (desativado por padrao)
    this.olRoutesEnabled = false

    // Botoes de time (carregam em background durante title screen)
    this.teamButtonImgs = {}
    for (const team of this.teams) {
      const img = new Image()
      img.src = `./assets/retrobowl/buttons/${team.name.toLowerCase()}.png`
      this.teamButtonImgs[team.name.toLowerCase()] = img
    }

    // Drag-to-throw state
    this.throwDrag = null  // { startX, startY, currentX, currentY }

    // Click handler
    this._onClick = this._onClick.bind(this)
    canvas.addEventListener('click', this._onClick)

    // Mousedown/move/up pra drag-to-throw
    this._onMouseDown = this._onMouseDown.bind(this)
    this._onMouseMove = this._onMouseMove.bind(this)
    this._onMouseUp = this._onMouseUp.bind(this)
    canvas.addEventListener('mousedown', this._onMouseDown)
    canvas.addEventListener('mousemove', this._onMouseMove)
    canvas.addEventListener('mouseup', this._onMouseUp)

    // Right click pra preset routes
    this._onRightClick = this._onRightClick.bind(this)
    canvas.addEventListener('contextmenu', this._onRightClick)

    // Setup
    this._resize()
    window.addEventListener('resize', () => this._resize())
  }

  _resize() {
    this.canvas.width = this.canvas.parentElement.clientWidth
    this.canvas.height = this.canvas.parentElement.clientHeight
    resizeField(this.canvas.width, this.canvas.height)

    // Inicializar camera na linha de scrimmage
    const scrimmageX = yardToX(this.ballPosition)
    this.cam.x = scrimmageX
    this.cam.y = FIELD.totalY + FIELD.totalHeight / 2
    this.cam.targetX = this.cam.x
    this.cam.targetY = this.cam.y
  }

  // === FORMACAO ===

  _setupFormation() {
    const formation = OFFENSIVE_FORMATIONS[this.currentFormation]
    const scrimmage = this.ballPosition

    const offenseColor = this.teams[this.selectedTeam].color
    const defenseColor = this.teams[this.opponentTeam].color

    this.offense = formation.players.map(p => {
      const player = new Player({
        x: yardToX(scrimmage + p.dx),
        y: lateralToY(p.y),
        role: p.role,
        team: 'offense',
        label: p.label,
      })
      player.startLateral = p.y
      player.teamColor = offenseColor
      return player
    })

    // Defesa reage a formacao
    const scheme = this._pickDefenseScheme()
    const defPositions = scheme.generate(this.offense, scrimmage)

    this.defense = defPositions.map(p => {
      const player = new Player({
        x: yardToX(scrimmage + p.dx),
        y: lateralToY(p.y),
        role: p.role,
        team: 'defense',
        label: p.label,
      })
      player.teamColor = defenseColor
      return player
    })
  }

  _pickDefenseScheme() {
    // Se o jogador escolheu uma defesa especifica, usar ela
    if (this.chosenDefense !== 'random') {
      this.sim.defenseScheme = this.chosenDefense
      return DEFENSIVE_SCHEMES[this.chosenDefense]
    }

    // Random: IA escolhe baseado na dificuldade e historico
    const schemes = ['cover1', 'cover2', 'cover3', 'cover4', 'man', 'blitz', 'tampa2']
    const difficulty = this.sim.difficulty

    if (difficulty <= 2) {
      // Facil: man ou cover2
      const pick = Math.random() < 0.6 ? 'man' : 'cover2'
      this.sim.defenseScheme = pick
      return DEFENSIVE_SCHEMES[pick]
    }

    // Adaptar baseado no historico
    const recentPlays = this.playHistory.slice(-5)
    const passRate = recentPlays.length > 0
      ? recentPlays.filter(p => p === 'pass').length / recentPlays.length
      : 0.5

    // Pesos por situacao
    let weights
    if (passRate > 0.7) {
      // Muito passe: mais blitz e cover3/4
      weights = { cover1: 5, cover2: 10, cover3: 15, cover4: 10, man: 15, blitz: 35, tampa2: 10 }
    } else if (passRate < 0.3) {
      // Muito corrida: mais cover2 e tampa2
      weights = { cover1: 10, cover2: 25, cover3: 15, cover4: 5, man: 15, blitz: 5, tampa2: 25 }
    } else {
      // Equilibrado
      weights = { cover1: 10, cover2: 15, cover3: 20, cover4: 10, man: 20, blitz: 10, tampa2: 15 }
    }

    const total = Object.values(weights).reduce((a, b) => a + b, 0)
    let roll = Math.random() * total
    for (const scheme of schemes) {
      roll -= weights[scheme]
      if (roll <= 0) {
        this.sim.defenseScheme = scheme
        return DEFENSIVE_SCHEMES[scheme]
      }
    }

    this.sim.defenseScheme = 'cover2'
    return DEFENSIVE_SCHEMES.cover2
  }

  // === HIT TESTS ===

  _hitTestOffense(x, y) {
    for (const player of this.offense) {
      if (player.role === 'qb') continue
      // OL so pode receber rotas se o toggle estiver ativo
      if (player.role === 'ol' && !this.olRoutesEnabled) continue
      if (player.containsPoint(x, y)) return player
    }
    return null
  }

  _checkAllRoutesDrawn() {
    const receivers = this.offense.filter(p => p.role !== 'qb')
    const anyDrawn = receivers.some(p => p.hasRoute)
    this._updateUI(anyDrawn)
  }

  _updateUI(showPlay) {
    const playBtn = document.getElementById('btn-play')
    if (playBtn) {
      playBtn.style.display = showPlay ? 'flex' : 'none'
    }
  }

  // === CLICKS ===

  _onClick(e) {
    const rect = this.canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    // Inicializar audio no primeiro click
    this.audio.init()

    // Title screen -> team select
    if (this.state === GAME_STATE.TITLE) {
      this.state = GAME_STATE.MENU
      this.audio.uiClick()
      return
    }

    // Menu (team select)
    if (this.state === GAME_STATE.MENU) {
      // Checar clicks nos botoes de time
      if (this._menuTeamButtons) {
        for (const btn of this._menuTeamButtons) {
          if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
            if (btn.teamIdx >= 0) {
              this.selectedTeam = btn.teamIdx
              this.audio.uiClick()
            }
            return
          }
        }
      }

      // Click no botao PLAY ou fora dos times = iniciar
      // Verificar se clicou no PLAY
      const playW = 200
      const playH = 48
      const playX = this.canvas.width / 2 - playW / 2
      const btnH2 = 32 * 1.6
      const gap = 6
      const playY = 110 + 4 * (btnH2 + gap) + 20

      if (x >= playX && x <= playX + playW && y >= playY && y <= playY + playH) {
        this._startGame()
      }
      return
    }

    // Escolher formacao
    if (this.state === GAME_STATE.FORMATION) {
      // Checar se clicou numa formacao
      this._handleFormationClick(x, y)
      return
    }

    // Stats screen
    if (this.state === GAME_STATE.STATS) {
      this._resetFullGame()
      return
    }

    // Passe agora eh via drag (mousedown/mouseup) — click nao lanca mais
  }

  // === DRAG-TO-THROW (estilo Retro Bowl / estilingue) ===
  // Clica no QB e arrasta pra tras — bola vai na direcao oposta

  _onMouseDown(e) {
    if (this.state !== GAME_STATE.SIMULATING || this.sim.state !== SIM_STATE.RUNNING) return

    const rect = this.canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    // Converter pra coordenadas do mundo (camera com zoom)
    const world = this._screenToWorld(x, y)

    // Clicar no QB inicia o drag
    const qb = this.offense.find(p => p.role === 'qb')
    if (!qb) return

    const dist = Math.sqrt((world.x - qb.x) ** 2 + (world.y - qb.y) ** 2)
    // Area de clique generosa (40px ao redor do QB, ajustada pelo zoom)
    if (dist < 40 / this.cam.zoom + 20) {
      this.throwDrag = {
        startX: x,
        startY: y,
        currentX: x,
        currentY: y,
        startTime: performance.now(),
      }
    }
  }

  _onMouseMove(e) {
    if (!this.throwDrag) return
    const rect = this.canvas.getBoundingClientRect()
    this.throwDrag.currentX = e.clientX - rect.left
    this.throwDrag.currentY = e.clientY - rect.top
  }

  _onMouseUp(e) {
    if (!this.throwDrag) return

    const drag = this.throwDrag
    this.throwDrag = null

    if (this.state !== GAME_STATE.SIMULATING || this.sim.state !== SIM_STATE.RUNNING) return

    const qb = this.offense.find(p => p.role === 'qb')
    if (!qb) return

    const dx = drag.currentX - drag.startX
    const dy = drag.currentY - drag.startY
    const dragDist = Math.sqrt(dx * dx + dy * dy)

    if (dragDist < 12) return

    // Estilingue: ponto-alvo eh oposto ao drag, partindo do QB
    // Multiplicador moderado — controle fino com drag curto, alcance com drag longo
    const throwDist = (dragDist / this.cam.zoom) * 4
    const targetX = qb.x - (dx / dragDist) * throwDist
    const targetY = qb.y - (dy / dragDist) * throwDist

    // Arco controlado pelo drag: curto = bullet, longo = lob
    const arcAmount = Math.min(1, dragDist / 150)

    // Receiver mais proximo do ponto-alvo (pra tracking da bola)
    const receivers = this.offense.filter(p => p.role !== 'qb' && p.role !== 'ol')
    let closest = null
    let closestDist = Infinity
    for (const r of receivers) {
      const d = Math.sqrt((r.x - targetX) ** 2 + (r.y - targetY) ** 2)
      if (d < closestDist) { closestDist = d; closest = r }
    }

    const receiver = closestDist < FIELD.pxPerYard * 15 ? closest : null
    this.sim.throwBallTo(qb, targetX, targetY, arcAmount, receiver)
    this.audio.uiClick()
  }

  _onRightClick(e) {
    e.preventDefault()

    if (this.state !== GAME_STATE.DRAWING) return

    const rect = this.canvas.getBoundingClientRect()
    const screenX = e.clientX - rect.left
    const screenY = e.clientY - rect.top
    const world = this._screenToWorld(screenX, screenY)

    // Right click em receiver -> menu de rotas preset
    const player = this._hitTestOffense(world.x, world.y)
    if (player) {
      this.showPresetMenu = true
      this.presetTarget = player
      this.presetMenuX = screenX
      this.presetMenuY = screenY
    } else {
      this.showPresetMenu = false
      this.presetTarget = null
    }
  }

  _handleFormationClick(x, y) {
    const formations = this.formationKeys
    const plays = this.presetPlayKeys
    const centerX = this.canvas.width / 2

    const W = this.canvas.width
    const H = this.canvas.height

    // === Tabs ===
    const tabY = 46
    const tabIds = ['formations', 'pass', 'run']
    const tabW2 = Math.min(160, (W - 80) / 3 - 8)
    const tabGap = 6
    const totalTabW = 3 * (tabW2 + tabGap) - tabGap
    const tabStartX = centerX - totalTabW / 2
    const tabH = 30

    for (let i = 0; i < 3; i++) {
      const tx = tabStartX + i * (tabW2 + tabGap)
      if (x >= tx && x <= tx + tabW2 && y >= tabY && y <= tabY + tabH) {
        this.playbookTab = tabIds[i]
        this.audio.uiClick()
        return
      }
    }

    // === Defesa ===
    const defY = tabY + tabH + 10
    const defW = 48
    const defGap2 = 4
    const totalDefW = this.defenseOptions.length * (defW + defGap2) - defGap2
    const defStartX = centerX - totalDefW / 2

    for (let i = 0; i < this.defenseOptions.length; i++) {
      const dx = defStartX + i * (defW + defGap2)
      if (x >= dx && x <= dx + defW && y >= defY && y <= defY + 20) {
        this.chosenDefense = this.defenseOptions[i]
        this.audio.uiClick()
        return
      }
    }

    // === Click nos items do grid ===
    if (this._pickerLayout) {
      const { contentY, itemH, itemGap, cols, colW, gridStartX, items, itemType } = this._pickerLayout

      for (let i = 0; i < items.length; i++) {
        const col = i % cols
        const row = Math.floor(i / cols)
        const ix = gridStartX + col * (colW + 8)
        const iy = contentY + row * (itemH + itemGap)

        if (x >= ix && x <= ix + colW && y >= iy && y <= iy + itemH) {
          const item = items[i]
          this.audio.uiClick()

          if (itemType === 'formation') {
            this.currentFormation = item.key
            this.formationIndex = formations.indexOf(item.key)
            this.selectedPresetPlay = null
            this._enterDrawing()
          } else {
            const play = PRESET_PLAYS[item.key]
            this.currentFormation = play.formation
            this.selectedPresetPlay = item.key
            this._enterDrawingWithPresetPlay(item.key)
          }
          return
        }
      }
    }

    // === PUNT no 4th down ===
    if (this.down === 4) {
      if (x >= centerX - 40 && x <= centerX + 40 && y >= H - 25 && y <= H - 5) {
        this.audio.uiClick()
        this._punt()
        return
      }
    }
  }

  // Entrar no modo drawing com uma jogada preset aplicada
  _enterDrawingWithPresetPlay(playKey) {
    this.state = GAME_STATE.DRAWING
    this._setupFormation()
    this.drawing.enable()

    // Verificar se eh jogada de corrida
    const play = PRESET_PLAYS[playKey]
    if (play.type === 'run') {
      this.currentRunPlay = playKey
    } else {
      this.currentRunPlay = null
    }

    // Aplicar rotas de todos os receivers da jogada
    for (const player of this.offense) {
      if (player.role === 'qb') continue
      const routeKey = play.routes[player.label]
      if (!routeKey || !PRESET_ROUTES[routeKey]) continue

      const isTopSide = player.y < FIELD.totalY + FIELD.totalHeight / 2
      const preset = PRESET_ROUTES[routeKey]
      const waypoints = preset.generate(isTopSide)
      const points = [{ x: player.x, y: player.y }]

      for (const wp of waypoints) {
        const lastPoint = points[points.length - 1]
        points.push({
          x: lastPoint.x + wp.dx * FIELD.pxPerYard,
          y: lastPoint.y + wp.dy * FIELD.pxPerYard * 0.432,
        })
      }

      // Interpolar entre waypoints
      const detailedPoints = []
      for (let i = 0; i < points.length - 1; i++) {
        const steps = 20
        for (let s = 0; s <= steps; s++) {
          const t = s / steps
          detailedPoints.push({
            x: points[i].x + (points[i + 1].x - points[i].x) * t,
            y: points[i].y + (points[i + 1].y - points[i].y) * t,
          })
        }
      }

      const smoothed = smoothPath(detailedPoints, 2)
      const margin = FIELD.pxPerYard * 0.432 * 8
      player.route = smoothed.map(p => ({
        x: Math.max(FIELD.totalX, Math.min(FIELD.totalX + FIELD.totalWidth, p.x)),
        y: Math.max(FIELD.totalY + margin, Math.min(FIELD.totalY + FIELD.totalHeight - margin, p.y)),
      }))
      player.hasRoute = true
    }

    this._checkAllRoutesDrawn()
    this.showPresetMenu = false
  }

  // === ESTADOS DO JOGO ===

  _startGame() {
    this.audio.uiClick()

    // Carregar campo e sprites do time selecionado
    const team = this.teams[this.selectedTeam]
    const opponent = this.teams[this.opponentTeam]
    setFieldImage(team.slug)

    // Recarregar sprites com cores dos times
    this.sprites.loadAll(team.name.toLowerCase(), opponent.name.toLowerCase())

    this.state = GAME_STATE.FORMATION
    this.score = 0
    this.opponentScore = 0
    this.quarter = 1
    this.gameClock = this.gameClockTotal
    this.playsRun = 0
    this.sim.stats = {
      completions: 0,
      attempts: 0,
      touchdowns: 0,
      interceptions: 0,
      yardsTotal: 0,
      sacks: 0,
      rushAttempts: 0,
      rushYards: 0,
    }
    this.sim.difficulty = 1
    this.currentRunPlay = null
    this.playHistory = []
    this.playLog = []
    this.ballPosition = 25
    this.driveStartYard = 25
    this.down = 1
    this.yardsToGo = 10
  }

  _enterDrawing() {
    this.state = GAME_STATE.DRAWING
    this._setupFormation()
    this.drawing.enable()
    this._updateUI(false)
    this.showPresetMenu = false
    this.selectedPresetPlay = null
    this.currentRunPlay = null
  }

  startPlay() {
    if (this.state !== GAME_STATE.DRAWING) return

    this.state = GAME_STATE.SIMULATING
    this.drawing.disable()
    this.showPresetMenu = false
    this.canvas.style.cursor = 'pointer'

    this.sim.startYard = this.ballPosition

    // Jogada de corrida usa startRunPlay em vez de start
    if (this.currentRunPlay) {
      const play = PRESET_PLAYS[this.currentRunPlay]
      this.sim.startRunPlay(this.offense, this.defense, play.runner)
      // Registrar jogada de corrida no historico (defesa adaptativa)
      this.playHistory.push('run')
    } else {
      this.sim.start(this.offense, this.defense)
      // Registrar jogada de passe no historico (defesa adaptativa)
      this.playHistory.push('pass')
    }

    this.effects.clearTrails()
    this.playsRun++
  }

  _onPlayEnd(result, yards) {
    this.state = GAME_STATE.WAITING
    this.canvas.style.cursor = 'default'

    // Registrar resultado da jogada pro historico de stats
    const playType = this.currentRunPlay ? 'run' : 'pass'
    const yardsGained = result === 'sack' ? -7
      : (result === 'penalty' ? -5
      : (result === 'touchdown' ? Math.max(0, 100 - this.ballPosition)
      : (result === 'tackle' || result === 'out_of_bounds' ? Math.max(0, yards - this.ballPosition)
      : 0)))
    this.playLog.push({ result, yards: yardsGained, type: playType, play: this.playsRun })

    // Relogio anda
    this.gameClock -= 6 + Math.random() * 8 // 6-14 seg por jogada

    // Verificar fim de quarter
    if (this.gameClock <= 0) {
      this.quarter++
      this.gameClock = this.gameClockTotal

      if (this.quarter > 4) {
        // Fim do jogo
        setTimeout(() => {
          this.state = GAME_STATE.STATS
        }, 800)
        return
      }
    }

    // Oponente marca pontos com o tempo (pressure)
    if (this.playsRun % 6 === 0 && this.playsRun > 0) {
      this.opponentScore += 3 // field goal do oponente
    }

    // Aumentar dificuldade gradualmente
    this.sim.difficulty = Math.min(5, 1 + Math.floor(this.playsRun / 4))

    // Transicoes rapidas — menos espera, mais jogando
    const quickTransition = (fn, delay) => setTimeout(fn, delay)

    switch (result) {
      case 'touchdown':
        this.score += 6
        quickTransition(() => {
          this.state = GAME_STATE.KICK
          this.kickBarPos = 0
          this.kickBarDirection = 1
          this.kickBarSpeed = 3
          this.kickResult = null
          this.kickTimer = 0
        }, 600)
        break

      case 'interception':
      case 'sack':
        if (result === 'sack') {
          this.ballPosition = Math.max(1, this.ballPosition - 7)
          this.down++
          if (this.down > 4) {
            quickTransition(() => this._newDrive(), 500)
          } else {
            quickTransition(() => { this.state = GAME_STATE.FORMATION }, 400)
          }
        } else {
          quickTransition(() => this._newDrive(), 600)
        }
        break

      case 'tackle':
      case 'out_of_bounds':
        this.ballPosition = Math.max(this.ballPosition, yards)
        this.down++

        if (this.ballPosition - this.driveStartYard >= this.yardsToGo) {
          this.down = 1
          this.yardsToGo = 10
          this.driveStartYard = this.ballPosition
        }

        if (this.down > 4) {
          quickTransition(() => this._newDrive(), 500)
        } else {
          quickTransition(() => {
            this.effects.startTransition(0.3)
            this.state = GAME_STATE.FORMATION
          }, 400)
        }
        break

      case 'incomplete':
        this.down++
        if (this.down > 4) {
          quickTransition(() => this._newDrive(), 500)
        } else {
          quickTransition(() => {
            this.effects.startTransition(0.3)
            this.state = GAME_STATE.FORMATION
          }, 400)
        }
        break

      case 'penalty':
        this.ballPosition = Math.max(1, this.ballPosition - 5)
        this.down++
        if (this.down > 4) {
          quickTransition(() => this._newDrive(), 500)
        } else {
          quickTransition(() => {
            this.effects.startTransition(0.3)
            this.state = GAME_STATE.FORMATION
          }, 400)
        }
        break
    }
  }

  _newDrive() {
    this.ballPosition = 20 + Math.floor(Math.random() * 15)
    this.driveStartYard = this.ballPosition
    this.down = 1
    this.yardsToGo = 10
    this.sim.state = SIM_STATE.IDLE
    this.state = GAME_STATE.FORMATION
    this.effects.startTransition(0.3)

    for (const p of [...this.offense, ...this.defense]) {
      p.reset()
    }
  }

  // Punt: devolver a bola no 4th down (simula punt + 3-and-out do oponente)
  _punt() {
    // Mostra mensagem rapida de punt
    this.sim.message = 'PUNT!'
    this.sim.messageTimer = 90
    this.sim.result = 'punt'
    this.state = GAME_STATE.WAITING

    // Relogio anda um pouco
    this.gameClock -= 15 + Math.random() * 10

    // Nova drive de uma posicao mais avancada
    setTimeout(() => {
      this._newDrive()
    }, 500)
  }

  resetPlay() {
    this.sim.state = SIM_STATE.IDLE
    this.sim.message = ''
    this.effects.clearTrails()

    for (const p of [...this.offense, ...this.defense]) {
      p.reset()
    }

    this.state = GAME_STATE.FORMATION
    this._updateUI(false)
  }

  _resetFullGame() {
    this.audio.uiClick()
    this.state = GAME_STATE.TITLE
  }

  // Aplicar rota preset
  applyPresetRoute(routeKey) {
    if (!this.presetTarget) return

    const preset = PRESET_ROUTES[routeKey]
    const player = this.presetTarget
    const isTopSide = player.y < FIELD.totalY + FIELD.totalHeight / 2

    const waypoints = preset.generate(isTopSide)
    const points = [{ x: player.x, y: player.y }]

    for (const wp of waypoints) {
      const lastPoint = points[points.length - 1]
      points.push({
        x: lastPoint.x + wp.dx * FIELD.pxPerYard,
        y: lastPoint.y + wp.dy * FIELD.pxPerYard * 0.432,
      })
    }

    // Interpolar entre waypoints pra criar path suave
    const detailedPoints = []
    for (let i = 0; i < points.length - 1; i++) {
      const steps = 20
      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        detailedPoints.push({
          x: points[i].x + (points[i + 1].x - points[i].x) * t,
          y: points[i].y + (points[i + 1].y - points[i].y) * t,
        })
      }
    }

    const smoothed = smoothPath(detailedPoints, 2)
    player.route = smoothed
    player.hasRoute = true

    this.showPresetMenu = false
    this.presetTarget = null
    this.audio.uiClick()
    this._checkAllRoutesDrawn()
  }

  // === GAME LOOP ===

  start() {
    this.lastTime = performance.now()
    this._loop()
  }

  _loop() {
    const now = performance.now()
    const rawDt = Math.min((now - this.lastTime) / 1000, 0.05)
    this.lastTime = now
    this.time = now

    // Aplicar slow motion
    const dt = rawDt * this.effects.slowMoScale

    this._update(dt, rawDt)
    this._render()

    this.input.endFrame()
    requestAnimationFrame(() => this._loop())
  }

  _update(dt, rawDt) {
    // Efeitos sempre atualizam (com dt real pra nao ficar em slow-mo)
    this.effects.update(rawDt)

    // QB se move com WASD durante a simulacao
    if (this.state === GAME_STATE.SIMULATING) {
      const qb = this.offense.find(p => p.role === 'qb')

      // QB move com WASD (no pocket ou scramble)
      if (qb && qb.hasBall && (this.sim.state === SIM_STATE.RUNNING || this.sim.state === SIM_STATE.QB_SCRAMBLE)) {
        const movement = this.input.getMovement()
        if (movement.x !== 0 || movement.y !== 0) {
          qb.moveWithInput(movement, dt)
        }

        // Q = QB scramble (correr com a bola)
        if (this.input.wasPressed('q')) {
          this.sim.qbScramble(qb)
        }
      }

      // Controlar runner (receiver com bola ou RB apos handoff)
      if (this.sim.state === SIM_STATE.AFTER_CATCH ||
          (this.sim.state === SIM_STATE.AFTER_CATCH && this.sim.isRunPlay)) {
        const runner = this.sim.targetReceiver
        if (runner && runner.hasBall) {
          const movement = this.input.getMovement()
          if (movement.x !== 0 || movement.y !== 0) {
            runner.hasRoute = false  // parar de seguir rota
            runner.moveWithInput(movement, dt)
          }
        }
      }

      this.sim.update(this.offense, this.defense, dt)
    }

    // Atualizar animacoes dos sprites
    const isPlaying = this.state === GAME_STATE.SIMULATING || this.state === GAME_STATE.WAITING
    for (const p of [...this.offense, ...this.defense]) {
      p.updateAnimation(this.sprites, rawDt, isPlaying)
    }

    // Preset route menu: clicar no item
    if (this.showPresetMenu && this.state === GAME_STATE.DRAWING) {
      // Teclas 1-7 pra selecionar rota rapido
      for (let i = 0; i < this.presetRouteKeys.length; i++) {
        if (this.input.wasPressed((i + 1).toString())) {
          this.applyPresetRoute(this.presetRouteKeys[i])
          break
        }
      }

      // Escape fecha o menu
      if (this.input.wasPressed('escape')) {
        this.showPresetMenu = false
        this.presetTarget = null
      }
    }

    // === KICK mini-game (extra point) ===
    if (this.state === GAME_STATE.KICK) {
      if (!this.kickResult) {
        // Oscilar a barra entre -1 e 1
        this.kickBarPos += this.kickBarDirection * this.kickBarSpeed * rawDt
        // Acelerar levemente pra ficar mais dificil
        this.kickBarSpeed += rawDt * 0.3

        // Inverter direcao nos limites
        if (this.kickBarPos >= 1) {
          this.kickBarPos = 1
          this.kickBarDirection = -1
        } else if (this.kickBarPos <= -1) {
          this.kickBarPos = -1
          this.kickBarDirection = 1
        }

        // SPACE pra chutar
        if (this.input.wasPressed(' ')) {
          const absPos = Math.abs(this.kickBarPos)

          // Sweet spot: centro ~40% da barra (absPos < 0.4)
          if (absPos < 0.2) {
            // Centro perfeito — sempre bom
            this.kickResult = 'good'
            this.score += 1
          } else if (absPos < 0.4) {
            // Sweet spot — bom
            this.kickResult = 'good'
            this.score += 1
          } else if (absPos < 0.6) {
            // Levemente fora — probabilidade de 50%
            if (Math.random() < 0.5) {
              this.kickResult = 'good'
              this.score += 1
            } else {
              this.kickResult = 'no_good'
            }
          } else {
            // Muito fora — no good
            this.kickResult = 'no_good'
          }

          this.kickTimer = 0
          if (this.audio) {
            if (this.kickResult === 'good') {
              this.audio.crowdCheer()
            } else {
              this.audio.crowdGroan()
            }
          }
        }
      } else {
        // Mostrar resultado por 1s, depois nova drive
        this.kickTimer += rawDt
        if (this.kickTimer >= 1.0) {
          this._newDrive()
        }
      }
    }

    // Camera: atualizar alvo e interpolar
    this._updateCamera(rawDt)

    // Space pra play
    if (this.state === GAME_STATE.DRAWING && this.input.wasPressed(' ')) {
      const anyDrawn = this.offense.filter(p => p.role !== 'qb').some(p => p.hasRoute)
      if (anyDrawn) this.startPlay()
    }

    // Escape pra reset
    if (this.state === GAME_STATE.SIMULATING && this.input.wasPressed('escape')) {
      this.resetPlay()
    }

  }

  // === CAMERA ===

  _updateCamera(dt) {
    const fieldCenterY = FIELD.totalY + FIELD.totalHeight / 2

    // Posicao X da linha de scrimmage
    const scrimmageX = yardToX(this.ballPosition)

    if (this.state === GAME_STATE.SIMULATING || this.state === GAME_STATE.WAITING) {
      // Durante a jogada: seguir a acao
      let focusX = scrimmageX
      let focusY = fieldCenterY

      const qb = this.offense.find(p => p.role === 'qb')

      if (this.sim.state === SIM_STATE.THROWING && this.sim.ball) {
        focusX = this.sim.ball.x
        focusY = this.sim.ball.y
      } else if (this.sim.state === SIM_STATE.AFTER_CATCH && this.sim.targetReceiver) {
        focusX = this.sim.targetReceiver.x
        focusY = this.sim.targetReceiver.y
      } else if (this.sim.state === SIM_STATE.QB_SCRAMBLE && qb) {
        focusX = qb.x
        focusY = qb.y
      } else if (qb) {
        focusX = qb.x
        focusY = fieldCenterY
      }

      this.cam.targetX = focusX
      this.cam.targetY = focusY

      // Durante o drag do estilingue: zoom out pra ver todos os receivers
      if (this.throwDrag && this.sim.state === SIM_STATE.RUNNING) {
        this.cam.targetZoom = 0.45
        // Centralizar entre QB e os receivers mais distantes
        if (qb) {
          const allReceivers = this.offense.filter(p => p.role !== 'qb' && p.role !== 'ol')
          if (allReceivers.length > 0) {
            let maxX = qb.x
            for (const r of allReceivers) { if (r.x > maxX) maxX = r.x }
            this.cam.targetX = (qb.x + maxX) / 2
          }
        }
      } else {
        this.cam.targetZoom = 0.65
      }
    } else if (this.state === GAME_STATE.DRAWING || this.state === GAME_STATE.FORMATION) {
      this.cam.targetX = scrimmageX + FIELD.pxPerYard * 15
      this.cam.targetY = fieldCenterY
      this.cam.targetZoom = 0.55
    } else if (this.state === GAME_STATE.KICK) {
      this.cam.targetX = yardToX(90)
      this.cam.targetY = fieldCenterY
      this.cam.targetZoom = 0.8
    } else {
      this.cam.targetX = scrimmageX
      this.cam.targetY = fieldCenterY
      this.cam.targetZoom = 0.7
    }

    // Interpolacao suave
    const t = 1 - Math.exp(-this.cam.lerpSpeed * dt)
    this.cam.x += (this.cam.targetX - this.cam.x) * t
    this.cam.y += (this.cam.targetY - this.cam.y) * t
    this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * t
  }

  // Converter coordenadas do mouse (tela) pra coordenadas do mundo
  _screenToWorld(screenX, screenY) {
    const cx = this.canvas.width / 2
    const cy = this.canvas.height / 2
    return {
      x: (screenX - cx) / this.cam.zoom + this.cam.x,
      y: (screenY - cy) / this.cam.zoom + this.cam.y,
    }
  }

  // === RENDER ===

  _render() {
    const { ctx, canvas } = this

    ctx.imageSmoothingEnabled = false
    ctx.fillStyle = '#0f0f1a'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    if (this.state === GAME_STATE.TITLE) {
      this._renderTitle(ctx)
      return
    }

    if (this.state === GAME_STATE.MENU) {
      this._renderMenu(ctx)
      return
    }

    if (this.state === GAME_STATE.STATS) {
      this._renderStats(ctx)
      return
    }

    // Aplicar camera (zoom + pan)
    ctx.save()

    const cx = canvas.width / 2
    const cy = canvas.height / 2
    ctx.translate(cx, cy)
    ctx.scale(this.cam.zoom, this.cam.zoom)
    ctx.translate(-this.cam.x, -this.cam.y)

    // Aplicar screen shake
    this.effects.applyShake(ctx)

    // Campo
    drawField(ctx)

    // Linha de scrimmage
    this._drawScrimmageLines(ctx)

    // Trails
    this.effects.drawTrails(ctx)

    // Rotas dos jogadores
    for (const player of this.offense) {
      player.drawRoute(ctx)
    }

    // Rota sendo desenhada
    this.drawing.drawCurrentPath(ctx)

    // Jogadores
    for (const player of [...this.defense, ...this.offense]) {
      player.draw(ctx, this.sprites)
    }

    // Bola
    this.sim.drawBall(ctx, this.sprites)

    // Preview do drag-to-throw
    if (this.throwDrag && this.sim.state === SIM_STATE.RUNNING) {
      const drag = this.throwDrag
      const qb2 = this.offense.find(p => p.role === 'qb')
      if (qb2) {
        const dx = drag.currentX - drag.startX
        const dy = drag.currentY - drag.startY
        const dragDist = Math.sqrt(dx * dx + dy * dy)

        if (dragDist > 10) {
          // Ponto-alvo (oposto ao drag)
          const throwDist = (dragDist / this.cam.zoom) * 4
          const targetX = qb2.x - (dx / dragDist) * throwDist
          const targetY = qb2.y - (dy / dragDist) * throwDist
          const arc = Math.min(1, dragDist / 150)

          const cr = Math.floor(255 * arc)
          const cg = Math.floor(255 * (1 - arc * 0.6))

          // Linha do estilingue
          const dragWorld = this._screenToWorld(drag.currentX, drag.currentY)
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
          ctx.lineWidth = 2
          ctx.setLineDash([4, 4])
          ctx.beginPath()
          ctx.moveTo(qb2.x, qb2.y)
          ctx.lineTo(dragWorld.x, dragWorld.y)
          ctx.stroke()
          ctx.setLineDash([])

          // Trajetoria curva do QB ate o alvo — arco proporcional a altura real da bola
          ctx.strokeStyle = `rgba(${cr}, ${cg}, 50, 0.9)`
          ctx.lineWidth = 3.5
          ctx.setLineDash([8, 5])
          ctx.beginPath()
          ctx.moveTo(qb2.x, qb2.y)
          // Control point da quadratica precisa ser 2x a altura real do pico
          // Bola sobe arc * 80px no pico, entao control point = arc * 160
          const arcVisual = arc * 160
          const midX = (qb2.x + targetX) / 2
          const midY = (qb2.y + targetY) / 2 - arcVisual
          ctx.quadraticCurveTo(midX, midY, targetX, targetY)
          ctx.stroke()
          ctx.setLineDash([])

          // Circulo no ponto-alvo
          ctx.strokeStyle = `rgba(${cr}, ${cg}, 50, 0.6)`
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(targetX, targetY, 12, 0, Math.PI * 2)
          ctx.stroke()
          ctx.fillStyle = `rgba(${cr}, ${cg}, 50, 0.15)`
          ctx.fill()

          // Highlight no receiver mais proximo do alvo
          const receivers = this.offense.filter(p => p.role !== 'qb' && p.role !== 'ol')
          let closest = null
          let closestDist = Infinity
          for (const r of receivers) {
            const d = Math.sqrt((r.x - targetX) ** 2 + (r.y - targetY) ** 2)
            if (d < closestDist) { closestDist = d; closest = r }
          }
          if (closest && closestDist < FIELD.pxPerYard * 15) {
            ctx.strokeStyle = `rgba(${cr}, ${cg}, 50, 0.8)`
            ctx.lineWidth = 2.5
            ctx.beginPath()
            ctx.arc(closest.x, closest.y, closest.radius + 7, 0, Math.PI * 2)
            ctx.stroke()

            ctx.fillStyle = '#ffffff'
            ctx.font = 'bold 9px monospace'
            ctx.textAlign = 'center'
            ctx.fillText(closest.label, closest.x, closest.y - closest.radius - 10)
          }
        }
      }
    }

    // Barra de pressao no QB
    const qb = this.offense.find(p => p.role === 'qb')
    // Pressure bar removida (visual limpo)

    // Particulas
    this.effects.drawParticles(ctx)

    ctx.restore() // remove camera + shake

    // Flash overlay
    this.effects.drawFlash(ctx, canvas.width, canvas.height)

    // Transicao entre jogadas
    this.effects.drawTransition(ctx, canvas.width, canvas.height)

    // Slow-mo indicator
    this.effects.drawSlowMoIndicator(ctx, canvas.width)

    // Mensagem de resultado
    this.sim.drawMessage(ctx, canvas.width, canvas.height)

    // HUD
    this._drawHUD(ctx)

    // Formation picker
    if (this.state === GAME_STATE.FORMATION) {
      this._drawFormationPicker(ctx)
    }

    // Preset route menu
    if (this.showPresetMenu) {
      this._drawPresetMenu(ctx)
    }

    // Kick mini-game overlay
    if (this.state === GAME_STATE.KICK) {
      this._drawKickMiniGame(ctx)
    }

    // Instrucoes
    this._drawInstructions(ctx)
  }

  _drawScrimmageLines(ctx) {
    const scrimmageX = yardToX(this.ballPosition)

    // Linha de scrimmage (azul clara, solida, grossa)
    ctx.strokeStyle = 'rgba(80, 160, 255, 0.7)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(scrimmageX, FIELD.totalY)
    ctx.lineTo(scrimmageX, FIELD.totalY + FIELD.totalHeight)
    ctx.stroke()

    // Linha de first down (amarela, solida)
    const firstDownYard = this.driveStartYard + this.yardsToGo
    if (firstDownYard <= 100) {
      const firstDownX = yardToX(firstDownYard)
      ctx.strokeStyle = 'rgba(255, 215, 0, 0.7)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(firstDownX, FIELD.totalY)
      ctx.lineTo(firstDownX, FIELD.totalY + FIELD.totalHeight)
      ctx.stroke()
    }
  }

  _drawHUD(ctx) {
    if (this.state === GAME_STATE.FORMATION) return

    const p = 12

    // Fundo do HUD
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)'
    const hudW = 420
    const hudH = 54
    _roundRect(ctx, p, p, hudW, hudH, 10)
    ctx.fill()

    // Borda sutil
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'
    ctx.lineWidth = 1
    _roundRect(ctx, p, p, hudW, hudH, 10)
    ctx.stroke()

    // Down & distance
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 17px monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    const downText = `${this.down}${_ordinal(this.down)} & ${this.yardsToGo}`
    ctx.fillText(downText, p + 14, p + hudH / 2)

    // Score
    ctx.fillStyle = '#f59e0b'
    ctx.font = 'bold 17px monospace'
    ctx.fillText(`YOU ${this.score}`, p + 135, p + hudH / 2)

    ctx.fillStyle = '#ef4444'
    ctx.fillText(`CPU ${this.opponentScore}`, p + 225, p + hudH / 2)

    // Quarter e clock
    ctx.fillStyle = '#94a3b8'
    ctx.font = '13px monospace'
    const mins = Math.floor(Math.max(0, this.gameClock) / 60)
    const secs = Math.floor(Math.max(0, this.gameClock) % 60)
    const clockStr = `Q${this.quarter} ${mins}:${secs.toString().padStart(2, '0')}`
    ctx.fillText(clockStr, p + 325, p + hudH / 2 - 7)

    // Difficulty indicator
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
    ctx.font = '11px monospace'
    const diffStars = '★'.repeat(this.sim.difficulty) + '☆'.repeat(5 - this.sim.difficulty)
    ctx.fillText(diffStars, p + 325, p + hudH / 2 + 10)

    // Ultima jogada (canto superior direito)
    if (this.playLog.length > 0) {
      const last = this.playLog[this.playLog.length - 1]
      const lx = this.canvas.width - p - 200
      const ly = p

      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
      _roundRect(ctx, lx, ly, 200, 32, 8)
      ctx.fill()

      const resultColors = {
        touchdown: '#f59e0b', incomplete: '#94a3b8', tackle: '#ffffff',
        out_of_bounds: '#ffffff', interception: '#ef4444', sack: '#ef4444',
        penalty: '#fbbf24', punt: '#94a3b8',
      }

      ctx.fillStyle = resultColors[last.result] || '#ffffff'
      ctx.font = '11px monospace'
      ctx.textAlign = 'right'
      const yardStr = last.yards > 0 ? `+${last.yards}` : `${last.yards}`
      const typeStr = last.type === 'run' ? 'RUN' : 'PASS'
      ctx.fillText(
        `#${last.play} ${typeStr} ${last.result.toUpperCase()} ${yardStr} YDS`,
        lx + 192, ly + 20
      )
    }
  }

  _drawFormationPicker(ctx) {
    const formations = this.formationKeys
    const passPlays = this.presetPlayKeys.filter(k => !PRESET_PLAYS[k].type || PRESET_PLAYS[k].type !== 'run')
    const runPlays = this.presetPlayKeys.filter(k => PRESET_PLAYS[k].type === 'run')
    const W = this.canvas.width
    const H = this.canvas.height
    const cx = W / 2

    // Fundo semi-transparente sobre o campo
    ctx.fillStyle = 'rgba(6, 8, 16, 0.88)'
    ctx.fillRect(0, 0, W, H)

    // === Down info (topo) ===
    ctx.fillStyle = '#f59e0b'
    ctx.font = 'bold 18px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText(
      `${this.down}${_ordinal(this.down)} & ${this.yardsToGo}  |  Ball on ${this.ballPosition}`,
      cx, 16
    )

    // === Tabs ===
    const tabY = 46
    const tabs = [
      { id: 'formations', label: 'FORMATIONS', color: '#3b82f6' },
      { id: 'pass', label: 'PASS', color: '#f59e0b' },
      { id: 'run', label: 'RUN', color: '#22c55e' },
    ]
    const tabW = Math.min(160, (W - 80) / 3 - 8)
    const tabGap = 6
    const totalTabW = tabs.length * (tabW + tabGap) - tabGap
    const tabStartX = cx - totalTabW / 2
    const tabH = 30

    tabs.forEach((tab, i) => {
      const tx = tabStartX + i * (tabW + tabGap)
      const selected = this.playbookTab === tab.id

      if (selected) {
        ctx.fillStyle = tab.color
        _roundRect(ctx, tx, tabY, tabW, tabH, 5)
        ctx.fill()
        ctx.fillStyle = '#000000'
      } else {
        ctx.strokeStyle = '#334155'
        ctx.lineWidth = 1
        _roundRect(ctx, tx, tabY, tabW, tabH, 5)
        ctx.stroke()
        ctx.fillStyle = '#64748b'
      }

      ctx.font = 'bold 13px monospace'
      ctx.textAlign = 'center'
      ctx.fillText(tab.label, tx + tabW / 2, tabY + 10)
    })

    // === Defesa (linha abaixo das tabs) ===
    const defLabels = {
      random: 'AUTO', cover1: 'C1', cover2: 'C2', cover3: 'C3',
      cover4: 'C4', man: 'MAN', blitz: 'BLTZ', tampa2: 'T2',
    }
    const defY = tabY + tabH + 10
    const defW = 48
    const defGap = 4
    const totalDefW = this.defenseOptions.length * (defW + defGap) - defGap
    const defStartX = cx - totalDefW / 2

    ctx.fillStyle = '#475569'
    ctx.font = '10px monospace'
    ctx.textAlign = 'right'
    ctx.fillText('DEF:', defStartX - 8, defY + 7)

    this.defenseOptions.forEach((opt, i) => {
      const dx = defStartX + i * (defW + defGap)
      const selected = this.chosenDefense === opt

      ctx.fillStyle = selected ? 'rgba(239, 68, 68, 0.5)' : 'rgba(255, 255, 255, 0.04)'
      _roundRect(ctx, dx, defY, defW, 20, 3)
      ctx.fill()
      if (selected) {
        ctx.strokeStyle = '#ef4444'
        ctx.lineWidth = 1.5
        _roundRect(ctx, dx, defY, defW, 20, 3)
        ctx.stroke()
      }

      ctx.fillStyle = selected ? '#ffffff' : '#475569'
      ctx.font = 'bold 10px monospace'
      ctx.textAlign = 'center'
      ctx.fillText(defLabels[opt] || opt, dx + defW / 2, defY + 6)
    })

    // === Grid de items ===
    const contentY = defY + 32
    const availH = H - contentY - 20
    const margin = 40

    let items = []
    let itemType = 'formation'
    const tabColor = this.playbookTab === 'formations' ? '#3b82f6'
      : this.playbookTab === 'pass' ? '#f59e0b' : '#22c55e'

    if (this.playbookTab === 'formations') {
      items = formations.map(k => ({ key: k, name: OFFENSIVE_FORMATIONS[k].name, desc: OFFENSIVE_FORMATIONS[k].desc }))
      itemType = 'formation'
    } else if (this.playbookTab === 'pass') {
      items = passPlays.map(k => ({ key: k, name: PRESET_PLAYS[k].name, desc: PRESET_PLAYS[k].desc }))
      itemType = 'play'
    } else {
      items = runPlays.map(k => ({ key: k, name: PRESET_PLAYS[k].name, desc: PRESET_PLAYS[k].desc }))
      itemType = 'play'
    }

    // Calcular grid que cabe na tela
    const cols = Math.min(4, Math.max(2, Math.floor((W - margin * 2) / 220)))
    const itemGap = 6
    const colW = Math.floor((W - margin * 2 - (cols - 1) * itemGap) / cols)
    const rows = Math.ceil(items.length / cols)
    const itemH = Math.min(56, Math.floor((availH - (rows - 1) * itemGap) / rows))
    const gridW = cols * colW + (cols - 1) * itemGap
    const gridStartX = cx - gridW / 2

    items.forEach((item, i) => {
      const col = i % cols
      const row = Math.floor(i / cols)
      const ix = gridStartX + col * (colW + itemGap)
      const iy = contentY + row * (itemH + itemGap)

      if (iy + itemH > H - 10) return

      // Card
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)'
      _roundRect(ctx, ix, iy, colW, itemH, 6)
      ctx.fill()

      // Borda esquerda colorida
      ctx.fillStyle = tabColor
      _roundRect(ctx, ix, iy, 4, itemH, 6)
      ctx.fill()
      ctx.fillStyle = tabColor
      ctx.fillRect(ix + 2, iy, 2, itemH)

      // Nome
      ctx.fillStyle = '#e2e8f0'
      ctx.font = 'bold 14px monospace'
      ctx.textAlign = 'left'
      const nameY = itemH > 40 ? iy + 20 : iy + itemH / 2 - 4
      ctx.fillText(item.name, ix + 14, nameY)

      // Descricao (so se o card eh grande o suficiente)
      if (itemH > 40) {
        ctx.fillStyle = '#475569'
        ctx.font = '10px monospace'
        ctx.fillText(item.desc, ix + 14, iy + 36)
      }
    })

    this._pickerLayout = { contentY, itemH, itemGap, cols, colW, gridStartX, items, itemType }

    // === PUNT ===
    if (this.down === 4) {
      ctx.fillStyle = '#64748b'
      ctx.font = 'bold 13px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('[ PUNT ]', cx, H - 12)
    }
  }

  _drawPresetMenu(ctx) {
    if (!this.presetTarget) return

    const x = this.presetMenuX
    const y = this.presetMenuY
    const routes = this.presetRouteKeys
    const itemH = 28
    const menuW = 140
    const menuH = routes.length * itemH + 10

    // Ajustar pra nao sair da tela
    const mx = Math.min(x, this.canvas.width - menuW - 10)
    const my = Math.min(y, this.canvas.height - menuH - 10)

    // Fundo
    ctx.fillStyle = 'rgba(15, 15, 30, 0.95)'
    _roundRect(ctx, mx, my, menuW, menuH, 8)
    ctx.fill()

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'
    ctx.lineWidth = 1
    _roundRect(ctx, mx, my, menuW, menuH, 8)
    ctx.stroke()

    // Items
    routes.forEach((key, i) => {
      const route = PRESET_ROUTES[key]
      const iy = my + 8 + i * itemH

      ctx.fillStyle = '#94a3b8'
      ctx.font = '11px monospace'
      ctx.textAlign = 'left'
      ctx.fillText(`${i + 1}`, mx + 8, iy + 14)

      ctx.fillStyle = '#ffffff'
      ctx.font = '12px monospace'
      ctx.fillText(route.name, mx + 24, iy + 14)

      ctx.fillStyle = '#64748b'
      ctx.font = '9px monospace'
      ctx.fillText(route.desc, mx + 24, iy + 24)
    })
  }

  // Desenha o mini-game de extra point (barra oscilante)
  _drawKickMiniGame(ctx) {
    const cx = this.canvas.width / 2
    const cy = this.canvas.height / 2

    // Overlay escuro
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)

    // Titulo
    ctx.fillStyle = '#f59e0b'
    ctx.font = 'bold 32px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('EXTRA POINT', cx, cy - 80)

    // Dimensoes da barra
    const barWidth = 300
    const barHeight = 30
    const barX = cx - barWidth / 2
    const barY = cy - barHeight / 2

    // Fundo da barra
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
    _roundRect(ctx, barX - 2, barY - 2, barWidth + 4, barHeight + 4, 6)
    ctx.fill()

    // Zona vermelha (laterais — ruim)
    ctx.fillStyle = 'rgba(239, 68, 68, 0.4)'
    ctx.fillRect(barX, barY, barWidth, barHeight)

    // Zona amarela (margem — chance parcial)
    const yellowWidth = barWidth * 0.3 // 60% total, 30% de cada lado do centro
    const yellowX = barX + barWidth * 0.2
    ctx.fillStyle = 'rgba(245, 158, 11, 0.4)'
    ctx.fillRect(yellowX, barY, yellowWidth * 2, barHeight)

    // Sweet spot verde (centro 40%)
    const sweetWidth = barWidth * 0.4
    const sweetX = cx - sweetWidth / 2
    ctx.fillStyle = 'rgba(34, 197, 94, 0.5)'
    ctx.fillRect(sweetX, barY, sweetWidth, barHeight)

    // Borda da barra
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
    ctx.lineWidth = 2
    _roundRect(ctx, barX, barY, barWidth, barHeight, 4)
    ctx.stroke()

    // Marcas de referencia
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'
    ctx.lineWidth = 1
    for (let i = 1; i < 10; i++) {
      const markX = barX + (barWidth / 10) * i
      ctx.beginPath()
      ctx.moveTo(markX, barY + 2)
      ctx.lineTo(markX, barY + barHeight - 2)
      ctx.stroke()
    }

    // Linha central
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(cx, barY - 4)
    ctx.lineTo(cx, barY + barHeight + 4)
    ctx.stroke()

    if (!this.kickResult) {
      // Indicador movel (posicao: -1 a 1 mapeado pra barra)
      const indicatorX = cx + (this.kickBarPos * barWidth / 2)
      const indicatorW = 6
      const indicatorH = barHeight + 12

      // Glow no indicador
      ctx.shadowColor = '#ffffff'
      ctx.shadowBlur = 10
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(indicatorX - indicatorW / 2, barY - 6, indicatorW, indicatorH)
      ctx.shadowBlur = 0

      // Instrucao
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
      ctx.font = '16px monospace'
      ctx.fillText('Pressione SPACE para chutar!', cx, cy + 50)
    } else {
      // Resultado do chute
      const isGood = this.kickResult === 'good'
      ctx.fillStyle = isGood ? '#22c55e' : '#ef4444'
      ctx.font = 'bold 40px monospace'

      // Efeito de escala pulsante
      const scale = 1 + Math.sin(Date.now() * 0.008) * 0.05
      ctx.save()
      ctx.translate(cx, cy + 50)
      ctx.scale(scale, scale)
      ctx.fillText(isGood ? 'EXTRA POINT GOOD!' : 'NO GOOD!', 0, 0)
      ctx.restore()
    }
  }

  _drawInstructions(ctx) {
    ctx.textAlign = 'center'

    if (this.state === GAME_STATE.DRAWING) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
      ctx.font = '12px monospace'
      ctx.fillText(
        'Arraste nos receivers para desenhar rotas | Clique direito = rotas prontas | SPACE = play',
        this.canvas.width / 2,
        this.canvas.height - 16
      )
    } else if (this.state === GAME_STATE.SIMULATING && this.sim.state === SIM_STATE.RUNNING) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
      ctx.font = '12px monospace'
      ctx.fillText(
        'WASD = mover QB | Clique no receiver = lançar | Q = correr com bola | ESC = reset',
        this.canvas.width / 2,
        this.canvas.height - 16
      )
    } else if (this.state === GAME_STATE.SIMULATING && this.sim.state === SIM_STATE.RB_HANDOFF) {
      // Instrucao durante handoff da jogada de corrida
      ctx.fillStyle = 'rgba(245, 158, 11, 0.5)'
      ctx.font = '12px monospace'
      ctx.fillText(
        'HANDOFF em andamento...',
        this.canvas.width / 2,
        this.canvas.height - 16
      )
    } else if (this.state === GAME_STATE.SIMULATING && this.sim.isRunPlay && this.sim.state === SIM_STATE.AFTER_CATCH) {
      // RB correndo apos handoff
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
      ctx.font = '12px monospace'
      ctx.fillText(
        'RB correndo! ESC = reset',
        this.canvas.width / 2,
        this.canvas.height - 16
      )
    }
  }

  _renderTitle(ctx) {
    const W = this.canvas.width
    const H = this.canvas.height
    const cx = W / 2
    const cy = H / 2

    // Fundo com gradiente radial sutil
    const bg = ctx.createRadialGradient(cx, cy * 0.7, 0, cx, cy * 0.7, W * 0.8)
    bg.addColorStop(0, '#0f1923')
    bg.addColorStop(1, '#060a10')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    // Campo estilizado no fundo (linhas verticais sutis)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.015)'
    ctx.lineWidth = 1
    for (let i = 0; i < 20; i++) {
      const lx = W * 0.15 + (W * 0.7 / 20) * i
      ctx.beginPath()
      ctx.moveTo(lx, H * 0.25)
      ctx.lineTo(lx, H * 0.85)
      ctx.stroke()
    }

    // Faixa horizontal de campo (grama sutil)
    const grassGrad = ctx.createLinearGradient(0, cy - 80, 0, cy + 120)
    grassGrad.addColorStop(0, 'rgba(20, 60, 30, 0)')
    grassGrad.addColorStop(0.3, 'rgba(20, 60, 30, 0.15)')
    grassGrad.addColorStop(0.7, 'rgba(20, 60, 30, 0.15)')
    grassGrad.addColorStop(1, 'rgba(20, 60, 30, 0)')
    ctx.fillStyle = grassGrad
    ctx.fillRect(0, cy - 80, W, 200)

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // === TITULO ===
    // Sombra grande
    ctx.fillStyle = 'rgba(245, 158, 11, 0.08)'
    ctx.font = 'bold 100px monospace'
    ctx.fillText('SPIRAL', cx + 2, cy - 85 + 3)

    // Texto principal
    ctx.fillStyle = '#f59e0b'
    ctx.font = 'bold 100px monospace'
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.lineWidth = 8
    ctx.strokeText('SPIRAL', cx, cy - 85)
    ctx.fillText('SPIRAL', cx, cy - 85)

    // Brilho no titulo
    const titleGrad = ctx.createLinearGradient(cx - 200, cy - 120, cx + 200, cy - 50)
    titleGrad.addColorStop(0, '#f59e0b')
    titleGrad.addColorStop(0.5, '#fcd34d')
    titleGrad.addColorStop(1, '#f59e0b')
    ctx.fillStyle = titleGrad
    ctx.fillText('SPIRAL', cx, cy - 85)

    // Subtitulo
    ctx.fillStyle = '#64748b'
    ctx.font = 'bold 18px monospace'
    ctx.fillText('P L A Y M A K E R', cx, cy - 25)

    // Linhas decorativas ao lado do subtitulo
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(cx - 200, cy - 25)
    ctx.lineTo(cx - 115, cy - 25)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx + 115, cy - 25)
    ctx.lineTo(cx + 200, cy - 25)
    ctx.stroke()

    // === CONTROLES ===
    const controls = [
      { key: 'MOUSE', action: 'Draw routes on receivers' },
      { key: 'DRAG QB', action: 'Slingshot throw to aim passes' },
      { key: 'WASD', action: 'Move QB / runner after catch' },
      { key: 'Q', action: 'QB scramble' },
      { key: 'SPACE', action: 'Start play' },
    ]

    const boxW = 440
    const boxH = controls.length * 26 + 24
    const boxX = cx - boxW / 2
    const boxY = cy + 15

    // Fundo dos controles
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
    _roundRect(ctx, boxX, boxY, boxW, boxH, 8)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)'
    ctx.lineWidth = 1
    _roundRect(ctx, boxX, boxY, boxW, boxH, 8)
    ctx.stroke()

    controls.forEach((ctrl, i) => {
      const ky = boxY + 18 + i * 26

      // Key badge
      const keyW = ctx.measureText(ctrl.key).width + 16
      ctx.fillStyle = 'rgba(245, 158, 11, 0.15)'
      _roundRect(ctx, boxX + 16, ky - 9, Math.max(70, keyW), 20, 4)
      ctx.fill()

      ctx.fillStyle = '#f59e0b'
      ctx.font = 'bold 11px monospace'
      ctx.textAlign = 'left'
      ctx.fillText(ctrl.key, boxX + 24, ky + 1)

      // Action
      ctx.fillStyle = '#94a3b8'
      ctx.font = '12px monospace'
      ctx.fillText(ctrl.action, boxX + 110, ky + 1)
    })

    // === CLICK TO START (piscando) ===
    const pulse = 0.5 + Math.sin(this.time * 0.004) * 0.5
    ctx.textAlign = 'center'
    ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + pulse * 0.7})`
    ctx.font = 'bold 16px monospace'
    ctx.fillText('CLICK ANYWHERE TO CONTINUE', cx, boxY + boxH + 35)

    // Rodape
    ctx.fillStyle = '#1e293b'
    ctx.font = '9px monospace'
    ctx.fillText('Sprites: Retro Bowl / Spriters Resource', cx, H - 12)
  }

  _renderMenu(ctx) {
    const W = this.canvas.width
    const H = this.canvas.height
    const cx = W / 2

    // Fundo
    ctx.fillStyle = '#080c16'
    ctx.fillRect(0, 0, W, H)

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // === TITULO ===
    ctx.fillStyle = '#f59e0b'
    ctx.font = 'bold 48px monospace'
    ctx.strokeStyle = '#000000'
    ctx.lineWidth = 5
    ctx.strokeText('SPIRAL', cx, 50)
    ctx.fillText('SPIRAL', cx, 50)

    ctx.fillStyle = '#475569'
    ctx.font = 'bold 14px monospace'
    ctx.fillText('P L A Y M A K E R', cx, 80)

    // === GRID DE TIMES ===
    const gridTop = 110
    const btnW = 91 * 1.6  // escalar os botoes
    const btnH = 32 * 1.6
    const gap = 6
    const cols = 4
    const gridW = cols * (btnW + gap) - gap

    // AFC
    const afcX = cx - gridW - 20
    ctx.fillStyle = '#94a3b8'
    ctx.font = 'bold 12px monospace'
    ctx.fillText('AFC', afcX + gridW / 2, gridTop - 10)

    // NFC
    const nfcX = cx + 20
    ctx.fillText('NFC', nfcX + gridW / 2, gridTop - 10)

    // Ordem dos times no array
    const afcTeams = ['bills', 'dolphins', 'patriots', 'jets',
                      'broncos', 'chiefs', 'chargers', 'raiders',
                      'ravens', 'bengals', 'browns', 'steelers',
                      'texans', 'colts', 'jaguars', 'titans']
    const nfcTeams = ['cowboys', 'giants', 'eagles', 'commanders',
                      'cardinals', 'rams', '49ers', 'seahawks',
                      'bears', 'packers', 'lions', 'vikings',
                      'falcons', 'panthers', 'saints', 'buccaneers']

    // Guardar posicoes dos botoes pra click
    this._menuTeamButtons = []

    const drawTeamGrid = (teams, startX) => {
      teams.forEach((teamName, i) => {
        const col = i % cols
        const row = Math.floor(i / cols)
        const bx = startX + col * (btnW + gap)
        const by = gridTop + row * (btnH + gap)

        const teamIdx = this.teams.findIndex(t => t.name.toLowerCase() === teamName)
        const isSelected = teamIdx === this.selectedTeam

        // Desenhar botao do time (imagem individual, ja carregada no title)
        const btnImg = this.teamButtonImgs[teamName]
        if (btnImg && btnImg.complete && btnImg.naturalWidth > 0) {
          ctx.drawImage(btnImg, bx, by, btnW, btnH)
        } else {
          const team = this.teams[teamIdx]
          ctx.fillStyle = team ? team.color : '#333'
          _roundRect(ctx, bx, by, btnW, btnH, 4)
          ctx.fill()
          ctx.fillStyle = '#fff'
          ctx.font = 'bold 10px monospace'
          ctx.fillText(teamName.toUpperCase(), bx + btnW / 2, by + btnH / 2)
        }

        // Highlight se selecionado
        if (isSelected) {
          ctx.strokeStyle = '#f59e0b'
          ctx.lineWidth = 3
          _roundRect(ctx, bx - 1, by - 1, btnW + 2, btnH + 2, 5)
          ctx.stroke()
        }

        this._menuTeamButtons.push({ x: bx, y: by, w: btnW, h: btnH, teamIdx })
      })
    }

    drawTeamGrid(afcTeams, afcX)
    drawTeamGrid(nfcTeams, nfcX)

    // === BOTAO PLAY ===
    const playY = gridTop + 4 * (btnH + gap) + 20
    const playW = 200
    const playH = 48
    const playX = cx - playW / 2

    ctx.fillStyle = '#f59e0b'
    _roundRect(ctx, playX, playY, playW, playH, 6)
    ctx.fill()

    ctx.fillStyle = '#000000'
    ctx.font = 'bold 20px monospace'
    ctx.fillText('PLAY', cx, playY + playH / 2)

    // Rodape
    ctx.fillStyle = '#334155'
    ctx.font = '10px monospace'
    ctx.fillText('Draw routes. Throw passes. Score touchdowns.', cx, H - 15)
  }

  _renderStats(ctx) {
    const cx = this.canvas.width / 2
    const cy = this.canvas.height / 2
    const stats = this.sim.stats

    // Background
    ctx.fillStyle = '#0f0f1a'
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)

    // Titulo
    ctx.fillStyle = '#f59e0b'
    ctx.font = 'bold 36px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('GAME OVER', cx, cy - 150)

    // Placar final
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 48px monospace'
    ctx.fillText(`${this.score} - ${this.opponentScore}`, cx, cy - 90)

    ctx.fillStyle = this.score > this.opponentScore ? '#22c55e' : '#ef4444'
    ctx.font = 'bold 20px monospace'
    ctx.fillText(
      this.score > this.opponentScore ? 'VITÓRIA!' : (this.score === this.opponentScore ? 'EMPATE' : 'DERROTA'),
      cx, cy - 55
    )

    // Stats
    const statLines = [
      ['Passes', `${stats.completions}/${stats.attempts}`],
      ['Completion %', stats.attempts > 0 ? `${Math.round(stats.completions / stats.attempts * 100)}%` : '0%'],
      ['Corridas', `${stats.rushAttempts} (${stats.rushYards} yds)`],
      ['Touchdowns', stats.touchdowns.toString()],
      ['Interceptações', stats.interceptions.toString()],
      ['Yards totais', stats.yardsTotal.toString()],
      ['Sacks', stats.sacks.toString()],
    ]

    const startY = cy - 15
    statLines.forEach(([label, value], i) => {
      const sy = startY + i * 32

      ctx.fillStyle = '#94a3b8'
      ctx.font = '14px monospace'
      ctx.textAlign = 'right'
      ctx.fillText(label, cx - 15, sy)

      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 16px monospace'
      ctx.textAlign = 'left'
      ctx.fillText(value, cx + 15, sy)
    })

    // Botao de restart
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
    ctx.font = '14px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('Clique para jogar novamente', cx, cy + 190)
  }
}

// Helper: rounded rectangle (compativel)
function _roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r)
  } else {
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + r)
    ctx.lineTo(x + w, y + h - r)
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    ctx.lineTo(x + r, y + h)
    ctx.quadraticCurveTo(x, y + h, x, y + h - r)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
  }
}

function _ordinal(n) {
  const s = { 1: 'st', 2: 'nd', 3: 'rd', 4: 'th' }
  return s[n] || 'th'
}

// === INICIALIZACAO ===
export function initGame() {
  const canvas = document.getElementById('game-canvas')
  const game = new Game(canvas)

  document.getElementById('btn-play').addEventListener('click', () => {
    game.audio.init()
    game.startPlay()
  })

  document.getElementById('btn-reset').addEventListener('click', () => {
    game.audio.init()
    game.resetPlay()
  })

  const soundBtn = document.getElementById('btn-sound')
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      game.audio.init()
      const enabled = game.audio.toggle()
      soundBtn.textContent = enabled ? '🔊' : '🔇'
    })
  }

  game.start()
  return game
}
