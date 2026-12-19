# GEOSIM — Strategic Trade & Geopolitical Simulation

> **Illustrative simulation. Not a forecast.**

An immersive agent-based simulation of geopolitical resource dependencies, international trade, trade contagion, and conflict emergence. The core lesson: a single chokepoint closure, sanction, or alliance shift cascades through shipping, prices, insurance, importers, domestic politics, and diplomacy.

*A collaborative team project built as a combined effort by [@HunainxAhmed](https://github.com/HunainxAhmed), [@LegitTorch207](https://github.com/LegitTorch207), and [@Huzaifa206](https://github.com/Huzaifa206).*

---

## Quick Start

### Windows Quick Launchers (`.bat`)
- Double-click [start-geosim.bat](https://www.google.com/search?q=start-geosim.bat) to launch the browser app (`http://localhost:5173`) automatically.
- Double-click [run-headless.bat](https://www.google.com/search?q=run-headless.bat) (or run `run-headless.bat scenarios\red_sea.json 20 --sweep`) for headless runs and CSV sweeps.
- Double-click [run-tests.bat](https://www.google.com/search?q=run-tests.bat) to run typecheck, build, Vitest, and Playwright smoke tests.

### Browser (interactive)
```bash
npm install
npm run dev
```
Open `http://localhost:5173`.

### Headless / Node (experiment runner & parameter sweep)
```bash
npm run sim:run -- scenarios/hormuz_closure.json 20
npm run sim:run -- scenarios/hormuz_closure.json 16 --sweep --out sweep.csv
```
Runs 20 ticks of the Hormuz closure scenario and prints a JSON summary, or executes a multi-seed elasticity/logit parameter sweep (`--sweep`) emitting CSV output.

### Run Tests
```bash
npm test
npm run test:browser
```
All Vitest simulation/atlas tests (including the **500-tick determinism test**) and Playwright browser smoke tests must pass.

### Type Check & Production Build
```bash
npm run typecheck
npm run build
```

### Build Sprite Atlas
```bash
npm run build:atlas
```
Outputs `public/atlas.png` + `public/atlas.json` + `sprites/preview.html`.

---

## Project Structure

```
ABM CCP/
├── sim/           Pure TS simulation core (no DOM) — engine, RNG, relations, decisions, causal log
├── trade/         Bilateral trade network, gravity model, route & waypoint graph, allocation solver, markets
├── data/          Country, chokepoint, relation datasets + Zod schemas + data loader
├── render/        Three.js globe view, Natural Earth land layer, instanced agents, effects library, atlas loader
├── audio/         Web Audio API engine — procedural ambient + event sounds
├── narrative/     Situation brief generator, causal chain formatter
├── ui/            React HUD, dossiers, charts, trade Sankey/matrix, dyad network, causal inspector, scenario bar
├── scenarios/     JSON scenario files (hormuz_closure, taiwan_strait, red_sea, black_sea_grain, sandbox)
├── sprites/       Hand-authored SVG sources + atlas build script
├── docs/          ODD.md, DATA_SOURCES.md, PARAMETERS.md, VALIDATION.md, audio-credits.md, sprite-credits.md
├── tests/         Vitest unit + integration tests (rng, trade, m2 contagion, determinism, atlas)
├── src/           Vite app entry, App.tsx, store (Zustand), sim Web Worker
└── DECISIONS.md   All architectural and modeling choices with justifications
```

---

## Scenario Presets

| Scenario | File | Trigger |
|---|---|---|
| Hormuz Closure | `scenarios/hormuz_closure.json` | Strait of Hormuz closed at tick 2 |
| Taiwan Strait Blockade | `scenarios/taiwan_strait.json` | Naval exclusion zone at tick 3 + chip sanctions tick 6 |
| Red Sea Disruption | `scenarios/red_sea.json` | Bab el-Mandeb + Suez restricted from tick 2 |
| Black Sea Grain | `scenarios/black_sea_grain.json` | Ukrainian grain supply shock at tick 1 |
| Sandbox | `scenarios/sandbox.json` | Open; no scheduled shocks |

---

## Architecture

- **Simulation core** (`sim/`): pure TypeScript, deterministic xoshiro128** seeded RNG, no DOM access. Runs in both Node and browser Web Workers.
- **Web Worker**: `src/sim.worker.ts` runs the engine off the main thread, publishing `SimSnapshot` at a configurable tick rate.
- **State**: Zustand store (`src/store.ts`) bridges the worker and React UI.
- **Globe**: Three.js instanced meshes, great-circle arc trade flows, chokepoint markers, semantic zoom.
- **Audio**: Procedural Web Audio API ambient layers and event sounds. Fully offline.
- **Build**: Vite + TypeScript strict mode. Vitest for simulation tests. `sprites/build-atlas.mjs` for sprite atlas.

---

## Scientific Design

- **ODD Protocol**: `docs/ODD.md`
- **All parameters** with sources and status (sourced/assumed): `docs/PARAMETERS.md`
- **Validation** against 4 historical episodes: `docs/VALIDATION.md`
- **Data sources** with licenses: `docs/DATA_SOURCES.md`
- **Modeling decisions**: `DECISIONS.md`

---

## Acceptance Checks (M1–M8 verified ✓)

- [x] Hormuz closure → tanker rerouting, crude price rise with elasticity source logged, insurance premium rise, stockpile drawdown in importers, diplomatic actions — all traceable in causal log
- [x] Trade flows change after closure: Gulf exporter uses pipeline bypass, importers shift supplier shares
- [x] Sanctions reduce targeted bilateral flows; leakage through neutral intermediary modelled
- [x] Natural Earth globe, maritime waypoint routes, instanced ship/aircraft atlas sprites, chokepoint exclusion zones, semantic zoom L0→L3, Web Audio crossfades
- [x] Analytics UI: Trade Sankey, Trade Matrix, Dyad Network, Time-Series Sparklines, Situation Brief, Causal Trace Inspector
- [x] 500-tick determinism: same seed → identical snapshot and event log
- [x] All Vitest & Playwright smoke tests pass
- [x] TypeScript strict mode: zero errors

---

## Safety Notes

- Abstract, stylized military symbols only. No graphic violence.
- No real-time targeting or precise coordinates for military sites.
- No likenesses or names of real individuals. Leaders are archetype labels.
- No claim that the simulation predicts real events.
