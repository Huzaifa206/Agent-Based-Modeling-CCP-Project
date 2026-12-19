# GeoSim-ABM System Architecture

## Overview
GeoSim-ABM is a pure TypeScript, deterministic, multi-layer agent-based simulation of global geopolitical dynamics, economic interdependence, maritime transport, military readiness, and adaptive stabilization. It runs identically in Node (Vitest, headless CLI runner) and in a browser Web Worker (`src/sim.worker.ts`) feeding a React + Three.js + Zustand briefing-room UI.

## Simulation Scheduler (Weekly Tick Order)
Each discrete tick (1 simulated week) executes inside `SimulationEngine.stepInternal()`:
1. **Scheduled Scenario Shocks** (`applyScheduledShocks`): chokepoint status changes, sanctions, tariffs, supply disruptions, environmental events, and demand surges.
2. **Environmental & Climate Updates** (`sim/environment.ts`): drought, flooding, extreme weather, water shortage, and infrastructure disruption.
3. **Dyadic Relation Evolution** (`sim/relations.ts`, `sim/diplomacy.ts`): asymmetric grievance decay, baseline mean reversion, trust recovery, conditional alliance activation, and 9-state `GeopoliticalState` classification.
4. **Autonomous Nation Decisions** (`sim/decisions.ts`): deterministic ISO-sorted softmax utility decisions (`hold`, `sanction`, `mediate`, `release_stockpile`, `reroute_trade`, `ceasefire`, etc.), emitting structured `DiplomaticMessage` records.
5. **Trade Allocation & Balances** (`trade/solver.ts`): capacity-constrained multinomial logit bilateral allocation across 6 commodities (`crude`, `lng`, `grain`, `natural_gas`, `fertilizer`, `semiconductors`), pipeline bypasses, and third-country sanction leakage.
6. **Commodity Market Clearing & Contagion** (`trade/markets.ts`): elastic price clearing (bounded `[0.3×ref, 4.5×ref]`), fleet absorption freight index, war-risk insurance premiums, inflation, and stability feedback.
7. **Food-Energy-Tech Nexus & Macro/Military Coupling** (`sim/engine.ts`): natural gas → fertilizer → grain → food affordability → social unrest / approval / unemployment; semiconductors → industrial capacity & defense readiness; war exhaustion & dynamic archetype adaptation.
8. **Chokepoint Risk Decay & Telemetry**: open chokepoint war-risk decays gradually; `buildSimAgentsSnapshot()` (`sim/agents.ts`) derives live stateful `VesselAgent`, `AircraftAgent`, `NavalTaskForceAgent`, and `PortAuthorityAgent` records from real simulation state.

## Technology Stack (Preserved)
- TypeScript `5.7.3` strict mode, Vite `7.0.0`
- React `19.3.1`, Zustand `5.1.0`, Three.js `0.187.0`, `d3-geo`, `topojson-client`, `world-atlas`
- Zod `3.24.2`, Vitest `3.0.5`, Playwright `1.65.1`, Web Audio API
