# Existing Project Audit — GeoSim-ABM

> Audited against actual repository source files on 2026-12-19.

## 1. Existing Technology Stack
- **Language & Build**: TypeScript `5.7.3` (strict mode, `noUncheckedIndexedAccess`), Vite `7.0.0`.
- **Frontend**: React `19.3.1`, Zustand `5.1.0` (`src/store.ts`), custom CSS (`src/index.css`), custom SVG analytics (`ui/TradeSankey.tsx`, `ui/TradeMatrix.tsx`, `ui/DyadNetwork.tsx`, `ui/ChartsPanel.tsx`).
- **3D Globe & Geography**: Three.js `0.187.0`, `d3-geo`, `topojson-client`, `world-atlas` (`countries-110m.json`), instanced sprite atlas (`public/atlas.png`, `public/atlas.json`, `sprites/build-atlas.mjs`).
- **Simulation Core**: Pure TypeScript (`sim/`, `trade/`, `data/`), zero DOM/WebGL imports. Runs in browser Web Worker (`src/sim.worker.ts`) and headless Node (`sim/runner.ts`).
- **Audio**: Procedural offline Web Audio API (`audio/engine.ts`).
- **Validation & Testing**: `zod` schemas (`data/schemas.ts`), Vitest `3.0.5` (`tests/*.test.ts`), Playwright `1.65.1` (`tests/browser.spec.ts`).

## 2. Existing Architecture & Data Flow
1. `data/` loads and validates countries (`M1_COUNTRIES_DATASET`, 12 countries), chokepoints (`CHOKEPOINTS_DATASET`, 13 chokepoints + 2 pipeline bypasses), and seeded dyadic relations (`relations.ts`).
2. `sim/engine.ts` (`SimulationEngine`) initializes `SeededRNG` (`xoshiro128**`), gravity priors (`trade/gravity.ts`), and commodity markets (`crude`, `lng`, `grain`).
3. Each `step()` (1 tick = 1 simulated week) runs:
   - `applyScheduledShocks()`
   - `stepRelations()` (grievance decay, baseline drift, trust recovery, conditional alliance activation)
   - `chooseAndApplyCountryDecision()` in sorted ISO3 order (softmax utility over archetype weights)
   - `runTradeAndBalances()` -> `solveTradeAllocation()` -> stockpile drawdowns/replenishment -> `updateMarketsAndContagion()` (elastic price clearing, freight/insurance contagion, inflation/stability feedback).
4. `src/sim.worker.ts` publishes immutable `SimSnapshot` objects to `src/store.ts` (Zustand), which drives `App.tsx`, `HUD`, `GlobeView`, `CountryDossier`, `ChokepointDossier`, `RightBriefingPanel`, `ScenarioBar`, and `CausalModal`.

## 3. Existing Functionality (Working)
- Deterministic `xoshiro128**` RNG (`sim/rng.ts`).
- Capacity-constrained multinomial logit trade solver with contract stickiness, pipeline bypasses, and third-country sanction leakage (`trade/solver.ts`).
- Elastic commodity price clearing & fleet-absorption freight/insurance contagion (`trade/markets.ts`).
- Causal event log with `traceCausalChain()` (`sim/causal.ts`) and `CausalModal`.
- 3D Natural Earth globe with semantic zoom (`L0`–`L3`), instanced vessel/aircraft/facility sprites, and Web Audio crossfades.
- Headless CLI runner and multi-seed parameter sweep (`sim/runner.ts`).
- `tsc --noEmit` passes with 0 errors; 13/14 Vitest tests pass (`tests/atlas.test.ts`, `rng.test.ts`, `trade.test.ts`, `m2_contagion.test.ts`, `sweep.test.ts`).

## 4. Existing Limitations, Bugs & Missing Requirements
1. **Performance Bottleneck (Test Failure)**: `tests/determinism.test.ts` times out (`8652ms > 5000ms` default) because `SimulationEngine.step()` calls `getSnapshot()` with `structuredClone` of the full state every tick and `solveTradeAllocation` rebuilds route candidates repeatedly.
2. **Country Scale & Attributes**: Only 12 countries are populated; missing richer macro/domestic/military attributes (GDP growth, national debt, FX reserves, trade balance, unemployment, food affordability, social unrest, war exhaustion, military readiness, defense expenditure, logistics, capital city, dynamic archetype adaptation).
3. **Commodities & Food-Energy-Tech Nexus**: Only `crude`, `lng`, `grain` exist. Missing `natural_gas`, `fertilizer`, `semiconductors` and explicit cross-commodity causal coupling (gas -> fertilizer -> grain -> food affordability -> stability; semiconductors -> industrial capacity & readiness).
4. **Maritime Graph & Transportation Agents**: `trade/routes.ts` uses static route lookup rather than a weighted maritime graph with Dijkstra/A* dynamic rerouting, congestion, and explicit stateful Cargo Vessel / Naval / Air / Port Authority agents in `SimSnapshot`.
5. **Diplomacy & Military**: No structured inter-agent message bus (`TRADE_PROPOSAL`, `SANCTION_NOTICE`, `CEASEFIRE_PROPOSAL`, etc.), no explicit 9-state geopolitical state machine (`PEACE`, `TRADE_FRICTION`, ..., `RECONSTRUCTION`), and limited military readiness/war exhaustion/de-escalation mechanics.
6. **Environmental & Climate System**: No drought, flood, extreme weather, or water-shortage shock mechanics.
7. **Scenarios & Experiment Framework**: 5 scenarios exist; missing S1–S6 research suite (specifically Global Demand Surge, Agricultural & Climate Crisis, Diplomatic & Economic Resilience, Globalization vs Friend-Shoring) and statistical summary/CI95/JSON+CSV export in UI.
8. **Dashboard Controls**: Missing live manual intervention controls (close chokepoint, trigger drought, impose sanctions, demand surge), seed/reset controls, and expanded Country/Economy/Military/Diplomacy intelligence views.
