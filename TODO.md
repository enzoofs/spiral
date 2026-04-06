# Spiral Playmaker — TODO

## Bugs pra resolver
- [x] Pés cortados nos sprites — pré-processamento com auto-detect de bounds
- [x] Fundo preto no qb_run.png e ball_spiral.png — removido por código (threshold RGB)
- [ ] Testar preset plays, scramble, penalty, FS centerfield

## Gameplay
- [x] Jogada de corrida (run plays) — HB Dive, HB Sweep, HB Draw com handoff
- [x] Extra point / field goal após touchdown — mini-game de timing
- [x] Punt no 4th down como opção
- [ ] Fumble — chance de soltar a bola no tackle
- [ ] Moves especiais do runner: spin, juke, hurdle, stiff arm

## IA da defesa
- [x] Zone coverage mais inteligente — reagir quando receiver entra na zona
- [x] Defesa ajustar ao longo do jogo (passa muito = mais blitz, corre muito = mais run defense)
- [x] Pass rush timer visual — barra maior, tick marks, "HURRY!" pulsante

## Visual & Polish
- [ ] Replay da jogada após TD ou interceptação
- [x] Animação de transição entre jogadas — cortina fade in/out
- [ ] Minimap do campo inteiro
- [ ] Uniforme customizável — cores dos times

## UX
- [ ] Tutorial nas primeiras jogadas
- [x] Estatísticas por jogada — HUD de última jogada + log completo
- [ ] Salvar/carregar jogadas customizadas (localStorage)
- [ ] Mobile touch support

## Longo prazo
- [ ] Modo 2 jogadores (um ataca, outro defende)
- [ ] Temporada/campeonato com progressão
- [ ] Editor de playbook — salvar jogadas favoritas
