# PRISM DASH

A twin-stick arena arcade game about grazing danger to cash a multiplier.
Skim past enemies and orbs to build CHAIN — every 5 grazes raises the
MULTIPLIER up to x8 — then dash through bullets for bonus chain, grab gold
cores, and survive escalating waves. Darts chase, bulwarks split, lancers
flash a warning line before they lunge, and weavers orbit and spit orbs.
Every fifth wave is a Prism Storm. Three lives, an extra life every 12,000
points, and a game-over screen that names what killed you.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static file server). No network, no build step.

- WASD / arrows — move
- Mouse — aim, hold click (or J / Space) — fire
- Shift / right click — dash (invulnerable, graze bonus)
- P — pause · M — mute · R — instant restart

Screenshot presets for reproducibility: `?shot=title|play|storm|over&seed=N`.

## Layout

- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `game/src/rng.js` — seeded random helpers
- `game/src/input.js` — keyboard and mouse state
- `game/src/waves.js` — enemy kinds and wave composition
- `game/src/world.js` — simulation: movement, grazing, scoring, waves
- `game/src/render.js` — canvas drawing: sprites, HUD, screens
- `game/src/audio.js` — synthesized sound effects
- `game/src/main.js` — boot, frame loop, screenshot presets

MIT licensed. Original code, art and sounds.
