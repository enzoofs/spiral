// === Formacoes ofensivas e defensivas ===

// Cada formacao define posicoes relativas a linha de scrimmage
// x = yards a partir da scrimmage (positivo = frente)
// y = posicao lateral no campo (0-53.3 yards)

// OL padrao: 5 linemen na linha de scrimmage
const OL_BASE = [
  { role: 'ol', label: 'LT', dx: -0.5, y: 22 },
  { role: 'ol', label: 'LG', dx: -0.5, y: 24 },
  { role: 'ol', label: 'C',  dx: -0.5, y: 26.65 },
  { role: 'ol', label: 'RG', dx: -0.5, y: 29 },
  { role: 'ol', label: 'RT', dx: -0.5, y: 31 },
]

export const OFFENSIVE_FORMATIONS = {
  shotgun: {
    name: 'Shotgun',
    desc: '3 WR, 1 TE, 1 RB, 5 OL',
    players: [
      { role: 'qb', label: 'QB', dx: -4, y: 26.65 },
      ...OL_BASE,
      { role: 'wr', label: 'W1', dx: 0, y: 12 },
      { role: 'wr', label: 'W2', dx: 0, y: 41 },
      { role: 'wr', label: 'W3', dx: 0, y: 19 },
      { role: 'te', label: 'TE', dx: 0, y: 33 },
      { role: 'rb', label: 'RB', dx: -2, y: 24 },
    ],
  },
  spread: {
    name: 'Spread',
    desc: '4 WR, 1 RB, 5 OL',
    players: [
      { role: 'qb', label: 'QB', dx: -4, y: 26.65 },
      ...OL_BASE,
      { role: 'wr', label: 'W1', dx: 0, y: 12 },
      { role: 'wr', label: 'W2', dx: 0, y: 41 },
      { role: 'wr', label: 'W3', dx: 0, y: 19 },
      { role: 'wr', label: 'W4', dx: 0, y: 34 },
      { role: 'rb', label: 'RB', dx: -2, y: 26.65 },
    ],
  },
  singleback: {
    name: 'Singleback',
    desc: '2 WR, 2 TE, 1 RB, 5 OL',
    players: [
      { role: 'qb', label: 'QB', dx: -1.5, y: 26.65 },
      ...OL_BASE,
      { role: 'wr', label: 'W1', dx: 0, y: 12 },
      { role: 'wr', label: 'W2', dx: 0, y: 41 },
      { role: 'te', label: 'T1', dx: 0, y: 21 },
      { role: 'te', label: 'T2', dx: 0, y: 32 },
      { role: 'rb', label: 'RB', dx: -4, y: 26.65 },
    ],
  },
  empty: {
    name: 'Empty',
    desc: '5 WR — passe puro',
    players: [
      { role: 'qb', label: 'QB', dx: -4, y: 26.65 },
      ...OL_BASE,
      { role: 'wr', label: 'W1', dx: 0, y: 12 },
      { role: 'wr', label: 'W2', dx: 0, y: 41 },
      { role: 'wr', label: 'W3', dx: 0, y: 19 },
      { role: 'wr', label: 'W4', dx: 0, y: 34 },
      { role: 'wr', label: 'W5', dx: -1, y: 18 },
    ],
  },
  iform: {
    name: 'I-Formation',
    desc: 'FB + HB atras do QB — corrida forte',
    players: [
      { role: 'qb', label: 'QB', dx: -1, y: 26.65 },
      ...OL_BASE,
      { role: 'wr', label: 'W1', dx: 0, y: 12 },
      { role: 'wr', label: 'W2', dx: 0, y: 41 },
      { role: 'te', label: 'TE', dx: 0, y: 33 },
      { role: 'rb', label: 'FB', dx: -3, y: 26.65 },
      { role: 'rb', label: 'RB', dx: -5, y: 26.65 },
    ],
  },
  pistol: {
    name: 'Pistol',
    desc: 'QB perto, RB atras — hibrido',
    players: [
      { role: 'qb', label: 'QB', dx: -2.5, y: 26.65 },
      ...OL_BASE,
      { role: 'wr', label: 'W1', dx: 0, y: 12 },
      { role: 'wr', label: 'W2', dx: 0, y: 41 },
      { role: 'wr', label: 'W3', dx: 0, y: 19 },
      { role: 'te', label: 'TE', dx: 0, y: 33 },
      { role: 'rb', label: 'RB', dx: -4.5, y: 26.65 },
    ],
  },
  tripsLeft: {
    name: 'Trips Left',
    desc: '3 WR lado esquerdo — overload',
    players: [
      { role: 'qb', label: 'QB', dx: -4, y: 26.65 },
      ...OL_BASE,
      { role: 'wr', label: 'W1', dx: 0, y: 12 },
      { role: 'wr', label: 'W2', dx: 0, y: 16 },
      { role: 'wr', label: 'W3', dx: 0, y: 20 },
      { role: 'wr', label: 'W4', dx: 0, y: 41 },
      { role: 'rb', label: 'RB', dx: -2, y: 29 },
    ],
  },
  tripsRight: {
    name: 'Trips Right',
    desc: '3 WR lado direito — overload',
    players: [
      { role: 'qb', label: 'QB', dx: -4, y: 26.65 },
      ...OL_BASE,
      { role: 'wr', label: 'W1', dx: 0, y: 12 },
      { role: 'wr', label: 'W2', dx: 0, y: 33 },
      { role: 'wr', label: 'W3', dx: 0, y: 37 },
      { role: 'wr', label: 'W4', dx: 0, y: 41 },
      { role: 'rb', label: 'RB', dx: -2, y: 24 },
    ],
  },
  bunch: {
    name: 'Bunch',
    desc: '3 WR agrupados — picks e mesh',
    players: [
      { role: 'qb', label: 'QB', dx: -4, y: 26.65 },
      ...OL_BASE,
      { role: 'wr', label: 'W1', dx: 0, y: 12 },
      { role: 'wr', label: 'W2', dx: 1, y: 38 },
      { role: 'wr', label: 'W3', dx: 0, y: 36 },
      { role: 'wr', label: 'W4', dx: -1, y: 39 },
      { role: 'rb', label: 'RB', dx: -2, y: 24 },
    ],
  },
  goalLine: {
    name: 'Goal Line',
    desc: 'Pesada — short yardage/TD',
    players: [
      { role: 'qb', label: 'QB', dx: -1, y: 26.65 },
      ...OL_BASE,
      { role: 'te', label: 'T1', dx: 0, y: 20 },
      { role: 'te', label: 'T2', dx: 0, y: 33 },
      { role: 'rb', label: 'FB', dx: -2.5, y: 26.65 },
      { role: 'rb', label: 'RB', dx: -4, y: 26.65 },
      { role: 'wr', label: 'W1', dx: 0, y: 12 },
    ],
  },
}

// DL padrao: 4 linemen defensivos
const DL_BASE = [
  { role: 'dl', label: 'DE', dx: 1, y: 22 },
  { role: 'dl', label: 'DT', dx: 1, y: 25 },
  { role: 'dl', label: 'DT', dx: 1, y: 28 },
  { role: 'dl', label: 'DE', dx: 1, y: 31 },
]

// Defesa — esquemas realistas com posicoes iniciais
export const DEFENSIVE_SCHEMES = {
  cover1: {
    name: 'Cover 1',
    desc: 'Man + 1 safety fundo',
    generate(offensePlayers) {
      const receivers = offensePlayers.filter(p => p.role !== 'qb' && p.role !== 'ol')
      const defenders = [...DL_BASE]
      receivers.forEach((rec, i) => {
        const roles = ['cb', 'cb', 'lb', 'lb', 'ss']
        const labels = ['CB', 'CB', 'LB', 'LB', 'SS']
        defenders.push({
          role: roles[i] || 'cb', label: labels[i] || 'DB',
          dx: 4 + Math.random() * 2, y: rec.startLateral || 26.65,
        })
      })
      defenders.push({ role: 'fs', label: 'FS', dx: 20, y: 26.65 })
      return defenders
    },
  },
  cover2: {
    name: 'Cover 2', desc: '2 safeties deep, zones rasas',
    generate() {
      return [ ...DL_BASE,
        { role: 'cb', label: 'CB', dx: 4, y: 12 },
        { role: 'cb', label: 'CB', dx: 4, y: 41 },
        { role: 'lb', label: 'LB', dx: 5, y: 20 },
        { role: 'lb', label: 'LB', dx: 5, y: 33 },
        { role: 'ss', label: 'SS', dx: 16, y: 16 },
        { role: 'fs', label: 'FS', dx: 16, y: 37 },
      ]
    },
  },
  cover3: {
    name: 'Cover 3', desc: '3 deep tercos, 3 underneath',
    generate() {
      return [ ...DL_BASE,
        { role: 'cb', label: 'CB', dx: 4, y: 12 },
        { role: 'cb', label: 'CB', dx: 4, y: 41 },
        { role: 'lb', label: 'LB', dx: 5, y: 26 },
        { role: 'cb', label: 'CB', dx: 18, y: 12 },
        { role: 'fs', label: 'FS', dx: 20, y: 26 },
        { role: 'cb', label: 'CB', dx: 18, y: 41 },
      ]
    },
  },
  cover4: {
    name: 'Cover 4', desc: '4 deep quartos, ultra conservador',
    generate() {
      return [ ...DL_BASE,
        { role: 'lb', label: 'LB', dx: 5, y: 22 },
        { role: 'lb', label: 'LB', dx: 5, y: 31 },
        { role: 'cb', label: 'CB', dx: 16, y: 12 },
        { role: 'ss', label: 'SS', dx: 16, y: 22 },
        { role: 'fs', label: 'FS', dx: 16, y: 31 },
        { role: 'cb', label: 'CB', dx: 16, y: 41 },
      ]
    },
  },
  man: {
    name: 'Man', desc: 'Marcacao homem a homem',
    generate(offensePlayers) {
      const receivers = offensePlayers.filter(p => p.role !== 'qb' && p.role !== 'ol')
      const defenders = [...DL_BASE]
      receivers.forEach((rec, i) => {
        const roles = ['cb', 'cb', 'lb', 'lb', 'ss']
        const labels = ['CB', 'CB', 'LB', 'LB', 'SS']
        defenders.push({
          role: roles[i] || 'cb', label: labels[i] || 'DB',
          dx: 4 + Math.random() * 2, y: rec.startLateral || 26.65,
        })
      })
      defenders.push({ role: 'fs', label: 'FS', dx: 20, y: 26.65 })
      return defenders
    },
  },
  blitz: {
    name: 'Blitz', desc: '2 LBs rush, resto man',
    generate() {
      return [ ...DL_BASE,
        { role: 'cb', label: 'CB', dx: 4, y: 12 },
        { role: 'cb', label: 'CB', dx: 4, y: 41 },
        { role: 'lb', label: 'LB', dx: 1.5, y: 22 },
        { role: 'lb', label: 'LB', dx: 1.5, y: 31 },
        { role: 'ss', label: 'SS', dx: 8, y: 26 },
        { role: 'fs', label: 'FS', dx: 18, y: 26 },
      ]
    },
  },
  tampa2: {
    name: 'Tampa 2', desc: 'Cover 2 + MLB deep middle',
    generate() {
      return [ ...DL_BASE,
        { role: 'cb', label: 'CB', dx: 4, y: 12 },
        { role: 'cb', label: 'CB', dx: 4, y: 41 },
        { role: 'lb', label: 'LB', dx: 5, y: 20 },
        { role: 'lb', label: 'MLB', dx: 6, y: 26 },
        { role: 'ss', label: 'SS', dx: 16, y: 16 },
        { role: 'fs', label: 'FS', dx: 16, y: 37 },
      ]
    },
  },
}

// Jogadas completas pre-definidas (formacao + rotas pra todos os receivers)
// Cada receiver eh referenciado pelo label na formacao
export const PRESET_PLAYS = {
  hailMary: {
    name: 'Hail Mary',
    desc: 'Todos fundo — tudo ou nada',
    formation: 'spread',
    routes: {
      W1: 'go',
      W2: 'go',
      W3: 'seam',
      W4: 'seam',
      RB: 'go',
    },
  },
  slantRoutes: {
    name: 'Slant Routes',
    desc: 'Slants rapidos — 3-step drop',
    formation: 'shotgun',
    routes: {
      W1: 'slant',
      W2: 'slant',
      W3: 'slant',
      TE: 'flat',
      RB: 'flat',
    },
  },
  screenPass: {
    name: 'Screen Pass',
    desc: 'Screen pro RB atras da linha',
    formation: 'singleback',
    routes: {
      W1: 'go',
      W2: 'go',
      T1: 'block',
      T2: 'block',
      RB: 'flat',
    },
  },
  fourVerticals: {
    name: 'Four Verticals',
    desc: '4 receivers fundo — estica zones',
    formation: 'spread',
    routes: {
      W1: 'go',
      W2: 'seam',
      W3: 'seam',
      W4: 'go',
      RB: 'flat',
    },
  },
  mesh: {
    name: 'Mesh',
    desc: 'Drags cruzados — mata man coverage',
    formation: 'spread',
    routes: {
      W1: 'go',
      W2: 'drag',
      W3: 'drag',
      W4: 'go',
      RB: 'flat',
    },
  },
  allCurls: {
    name: 'All Curls',
    desc: 'Curls em niveis — bom contra zone',
    formation: 'spread',
    routes: {
      W1: 'curl',
      W2: 'curl',
      W3: 'curl',
      W4: 'curl',
      RB: 'flat',
    },
  },
  cornerStrike: {
    name: 'Corner Strike',
    desc: 'Corner + flat — high-low na sideline',
    formation: 'shotgun',
    routes: {
      W1: 'post',
      W2: 'corner',
      W3: 'flat',
      TE: 'curl',
      RB: 'flat',
    },
  },

  // === Jogadas de corrida ===
  hbDive: {
    name: 'HB Dive',
    desc: 'Corrida reta pelo A gap',
    formation: 'singleback',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      W2: 'block',
      T1: 'block',
      T2: 'block',
      RB: 'dive',
    },
  },
  hbSweep: {
    name: 'HB Sweep',
    desc: 'Lateral e sobe pela ponta',
    formation: 'shotgun',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      W2: 'block',
      W3: 'block',
      TE: 'block',
      RB: 'sweep',
    },
  },
  hbDraw: {
    name: 'HB Draw',
    desc: 'Finge passe, corre pelo meio',
    formation: 'shotgun',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'go',
      W2: 'go',
      W3: 'slant',
      TE: 'out',
      RB: 'draw',
    },
  },

  // === Mais jogadas de passe ===
  deepPost: {
    name: 'Deep Post',
    desc: 'Post fundo + flat — ataca o meio',
    formation: 'shotgun',
    routes: {
      W1: 'post',
      W2: 'corner',
      W3: 'drag',
      TE: 'curl',
      RB: 'flat',
    },
  },
  tripsFlood: {
    name: 'Trips Flood',
    desc: '3 niveis na lateral — flood concept',
    formation: 'tripsRight',
    routes: {
      W1: 'curl',
      W2: 'go',
      W3: 'out',
      W4: 'flat',
      RB: 'block',
    },
  },
  bunchCross: {
    name: 'Bunch Cross',
    desc: 'Picks no bunch — mata man coverage',
    formation: 'bunch',
    routes: {
      W1: 'go',
      W2: 'corner',
      W3: 'drag',
      W4: 'flat',
      RB: 'curl',
    },
  },
  daggar: {
    name: 'Dagger',
    desc: 'Post + dig — ataca cover 2',
    formation: 'spread',
    routes: {
      W1: 'post',
      W2: 'out',
      W3: 'seam',
      W4: 'drag',
      RB: 'flat',
    },
  },
  smash: {
    name: 'Smash',
    desc: 'Corner + curl — high-low na lateral',
    formation: 'shotgun',
    routes: {
      W1: 'corner',
      W2: 'curl',
      W3: 'curl',
      TE: 'flat',
      RB: 'block',
    },
  },
  scissors: {
    name: 'Scissors',
    desc: 'Post + corner cruzados — estica zones',
    formation: 'spread',
    routes: {
      W1: 'post',
      W2: 'corner',
      W3: 'corner',
      W4: 'post',
      RB: 'flat',
    },
  },
  pistolPower: {
    name: 'Pistol PA',
    desc: 'Play action do pistol — go routes',
    formation: 'pistol',
    routes: {
      W1: 'go',
      W2: 'post',
      W3: 'slant',
      TE: 'seam',
      RB: 'flat',
    },
  },
  goalFade: {
    name: 'Goal Line Fade',
    desc: 'Fade na endzone — WR vs CB',
    formation: 'goalLine',
    routes: {
      W1: 'go',
      T1: 'flat',
      T2: 'drag',
      FB: 'block',
      RB: 'flat',
    },
  },

  // === Mais jogadas de corrida ===
  iFormDive: {
    name: 'I-Form Dive',
    desc: 'Corrida forte pelo meio com FB',
    formation: 'iform',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      W2: 'block',
      TE: 'block',
      FB: 'block',
      RB: 'dive',
    },
  },
  iFormSweep: {
    name: 'I-Form Sweep',
    desc: 'Sweep com FB liderando',
    formation: 'iform',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      W2: 'block',
      TE: 'block',
      FB: 'sweep',
      RB: 'sweep',
    },
  },
  pistolRun: {
    name: 'Pistol Run',
    desc: 'Corrida do pistol — opcao QB/RB',
    formation: 'pistol',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      W2: 'block',
      W3: 'block',
      TE: 'block',
      RB: 'dive',
    },
  },
  goalPush: {
    name: 'Goal Line Push',
    desc: 'Corrida curta — empurra no TD',
    formation: 'goalLine',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      T1: 'block',
      T2: 'block',
      FB: 'block',
      RB: 'dive',
    },
  },
  outsideZone: {
    name: 'Outside Zone',
    desc: 'Corrida pela ponta — leitura',
    formation: 'shotgun',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      W2: 'block',
      W3: 'block',
      TE: 'block',
      RB: 'sweep',
    },
  },

  // === Mais passe ===
  paDeepShot: {
    name: 'PA Deep Shot',
    desc: 'Play action I-Form — post + go',
    formation: 'iform',
    routes: {
      W1: 'post',
      W2: 'go',
      TE: 'seam',
      FB: 'flat',
      RB: 'block',
    },
  },
  paWaggle: {
    name: 'PA Waggle',
    desc: 'Play action — QB rola pra fora',
    formation: 'iform',
    routes: {
      W1: 'drag',
      W2: 'corner',
      TE: 'flat',
      FB: 'block',
      RB: 'block',
    },
  },
  levels: {
    name: 'Levels',
    desc: 'Empty — 3 niveis de profundidade',
    formation: 'empty',
    routes: {
      W1: 'out',
      W2: 'curl',
      W3: 'drag',
      W4: 'go',
      W5: 'flat',
    },
  },
  allGo: {
    name: 'All Go',
    desc: 'Todos fundo — Hail Mary empty',
    formation: 'empty',
    routes: {
      W1: 'go',
      W2: 'go',
      W3: 'go',
      W4: 'go',
      W5: 'go',
    },
  },
  spacing: {
    name: 'Spacing',
    desc: 'Trips — espalha a defesa em niveis',
    formation: 'tripsLeft',
    routes: {
      W1: 'out',
      W2: 'curl',
      W3: 'flat',
      W4: 'go',
      RB: 'block',
    },
  },
  yCross: {
    name: 'Y Cross',
    desc: 'Drag profundo + go — ataca o meio',
    formation: 'shotgun',
    routes: {
      W1: 'go',
      W2: 'curl',
      W3: 'drag',
      TE: 'seam',
      RB: 'flat',
    },
  },

  // === Mais corrida ===
  powerRun: {
    name: 'Power Run',
    desc: 'I-Form — FB abre caminho pro RB',
    formation: 'iform',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      W2: 'block',
      TE: 'block',
      FB: 'block',
      RB: 'dive',
    },
  },
  zoneRead: {
    name: 'Zone Read',
    desc: 'Pistol — QB le a defesa',
    formation: 'pistol',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      W2: 'block',
      W3: 'block',
      TE: 'block',
      RB: 'dive',
    },
  },
  counter: {
    name: 'Counter',
    desc: 'Finge pra um lado, corre pro outro',
    formation: 'singleback',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      W2: 'block',
      T1: 'block',
      T2: 'block',
      RB: 'sweep',
    },
  },
  fbDive: {
    name: 'FB Dive',
    desc: 'Goal line — FB corre pelo meio',
    formation: 'goalLine',
    type: 'run',
    runner: 'FB',
    routes: {
      W1: 'block',
      T1: 'block',
      T2: 'block',
      FB: 'dive',
      RB: 'block',
    },
  },
  tossSweep: {
    name: 'Toss Sweep',
    desc: 'Goal line — toss pra ponta',
    formation: 'goalLine',
    type: 'run',
    runner: 'RB',
    routes: {
      W1: 'block',
      T1: 'block',
      T2: 'block',
      FB: 'block',
      RB: 'sweep',
    },
  },
}

// Rotas pre-definidas (valores em yards, realistas NFL)
// isTopSide = jogador esta acima do centro do campo
// Convencao: dy positivo = pra baixo (direita no campo), negativo = pra cima (esquerda)
export const PRESET_ROUTES = {
  go: {
    name: 'Go / Fly',
    desc: 'Reto fundo, velocidade maxima',
    generate: () => [{ dx: 35, dy: 0 }],
  },
  slant: {
    name: 'Slant',
    desc: '3 yards reto, corta 45° pro centro',
    generate: (isTopSide) => [
      { dx: 3, dy: 0 },
      { dx: 7, dy: isTopSide ? 5 : -5 },
    ],
  },
  out: {
    name: 'Out',
    desc: '12 yards reto, corta 90° pra sideline',
    generate: (isTopSide) => [
      { dx: 12, dy: 0 },
      { dx: 0, dy: isTopSide ? -6 : 6 },
    ],
  },
  post: {
    name: 'Post',
    desc: '12 yards reto, diagonal pro centro',
    generate: (isTopSide) => [
      { dx: 12, dy: 0 },
      { dx: 10, dy: isTopSide ? 7 : -7 },
    ],
  },
  corner: {
    name: 'Corner / Flag',
    desc: '12 yards reto, diagonal pra sideline',
    generate: (isTopSide) => [
      { dx: 12, dy: 0 },
      { dx: 10, dy: isTopSide ? -7 : 7 },
    ],
  },
  curl: {
    name: 'Curl / Hitch',
    desc: '12 yards reto, volta pro QB',
    generate: () => [
      { dx: 12, dy: 0 },
      { dx: -2, dy: 0 },
    ],
  },
  drag: {
    name: 'Drag / Shallow Cross',
    desc: '2 yards reto, cruza o campo raso',
    generate: (isTopSide) => [
      { dx: 2, dy: 0 },
      { dx: 3, dy: isTopSide ? 15 : -15 },
    ],
  },
  flat: {
    name: 'Flat',
    desc: 'Curto pra sideline (safety valve)',
    generate: (isTopSide) => [
      { dx: 2, dy: isTopSide ? -6 : 6 },
    ],
  },
  seam: {
    name: 'Seam',
    desc: 'Reto fundo pelo hash (entre safeties)',
    generate: (isTopSide) => [
      { dx: 30, dy: isTopSide ? 2 : -2 },
    ],
  },

  // === Rotas de corrida ===
  dive: {
    name: 'Dive',
    desc: 'Reto pelo A/B gap',
    generate: () => [{ dx: 5, dy: 0 }],
  },
  sweep: {
    name: 'Sweep',
    desc: 'Lateral e sobe pela ponta',
    generate: (isTopSide) => [
      { dx: -2, dy: isTopSide ? -10 : 10 },
      { dx: 12, dy: 0 },
    ],
  },
  draw: {
    name: 'Draw',
    desc: 'Finge passe, corre pelo meio',
    generate: () => [
      { dx: -1, dy: 0 },
      { dx: 8, dy: 0 },
    ],
  },
  block: {
    name: 'Block',
    desc: 'Bloqueio na linha',
    generate: (isTopSide) => [
      { dx: 2, dy: isTopSide ? 1 : -1 },
    ],
  },
}
