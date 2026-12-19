# Changelog — GeoSim-ABM Transformation

## v0.2.0 — Research-Grade Upgrade (Preserving Existing Prototype & UI)
- **Performance**: Added `stepInternal()` in `sim/engine.ts` eliminating redundant `structuredClone` calls during multi-tick `run()` loops.
- **Scale & Countries**: Expanded `data/countries.ts` from 12 to 26 nations (`TWN`, `QAT`, `SGP`, `EGY`, `TUR`, `BRA`, `AUS`, `NOR`, `CAN`, `MEX`, `FRA`, `ITA`, `NLD`, `NGA`) with capital cities and extended macro/domestic/military attributes.
- **Commodities & Nexus**: Extended `CommodityId` from 3 to 6 (`crude`, `lng`, `grain`, `natural_gas`, `fertilizer`, `semiconductors`) with Food-Energy-Tech nexus coupling inside `sim/engine.ts`.
- **Maritime Graph**: Added `trade/maritimeGraph.ts` with weighted Dijkstra shortest-path routing and `lombok_strait` / `sunda_strait` alternative routes in `data/chokepoints.ts`.
- **Subsystems**: Added `sim/environment.ts` (drought/flooding/extreme weather/water shortage/infrastructure), `sim/diplomacy.ts` (9-state `GeopoliticalState` classifier & structured `DiplomaticMessage` queue), and `sim/agents.ts` (stateful `VesselAgent`, `AircraftAgent`, `NavalTaskForceAgent`, `PortAuthorityAgent`).
- **UI & Worker Integration**: Added `INTERVENE` message in `src/sim.worker.ts` and `src/store.ts`; extended `ui/ScenarioPicker.tsx` with S1–S6 selector; expanded `ui/CountryDossier.tsx` with macro, domestic, 6-commodity cover, and military readiness; added `OPS` tab in `ui/RightBriefingPanel.tsx` with live agent telemetry, manual interventions, diplomatic messages, and CSV/JSON exports.
- **Tests**: Added `tests/invariants.test.ts` validating inventory, trust, price bounds, Dijkstra rerouting, manual interventions, environmental shocks, and S1–S6 execution.
