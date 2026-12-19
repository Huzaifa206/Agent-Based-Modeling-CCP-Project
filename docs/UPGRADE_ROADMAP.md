# GeoSim-ABM Upgrade Roadmap

This roadmap maps all target capabilities directly onto the existing TypeScript/Vite/React/Web-Worker architecture without replacing its UI identity or technology stack.

## Phase 1: Core Simulation Engine & Performance (`sim/`)
- Optimize `SimulationEngine.step()` and `getSnapshot()` (avoid redundant `structuredClone` inside `step()`, cache static lookups) so 500-tick determinism runs in `< 2s`.
- Expand `CountryState` (`sim/types.ts`) with macro-economic (`gdpGrowth`, `debtToGdp`, `fxReservesUsdB`, `tradeBalanceUsdB`, `industrialCapacity`, `economicResilience`), domestic (`unemploymentRate`, `foodAffordability`, `socialUnrest`, `govApproval`, `warExhaustion`), military (`readiness`, `mobilization`, `logistics`, `defenseExpenditureUsdB`), and diplomatic (`diplomaticInfluence`, `reputation`, `capital`) fields.
- Support dynamic archetype adaptation when domestic instability or war exhaustion crosses thresholds.
- Expand country dataset (`data/countries.ts`) from 12 to 26+ major geopolitical/trade nations while preserving all 12 core M1 countries and backward compatibility.

## Phase 2: Weighted Maritime Graph & Transportation Agents (`trade/maritimeGraph.ts`, `sim/agents.ts`)
- Build weighted maritime graph (`trade/maritimeGraph.ts`) with Dijkstra shortest-path routing over ports, chokepoints, and alternative sea lanes (Cape of Good Hope, Lombok Strait, Sunda Strait), accounting for distance, capacity, congestion, fuel, insurance, and risk.
- Add stateful `VesselAgent`, `AircraftAgent`, `NavalTaskForceAgent`, and `PortAuthorityAgent` entities updated each tick and exposed in `SimSnapshot` so `render/agents.ts` renders actual simulation agents.

## Phase 3: Expanded Commodities & Food-Energy-Tech Nexus (`trade/markets.ts`, `sim/config.ts`)
- Extend `CommodityId` to include `natural_gas`, `fertilizer`, and `semiconductors` alongside `crude`, `lng`, `grain`.
- Implement explicit Food-Energy-Tech nexus equations:
  - Crude/LNG -> energy & freight costs -> industrial production.
  - Natural gas -> fertilizer production -> agricultural yield / grain supply.
  - Grain availability & price -> food affordability -> inflation & social unrest.
  - Semiconductors -> industrial capacity & defense readiness.

## Phase 4: Diplomacy, Messaging & Military Systems (`sim/relations.ts`, `sim/diplomacy.ts`, `sim/military.ts`)
- Add structured inter-agent `DiplomaticMessage` queue (`TRADE_PROPOSAL`, `SANCTION_NOTICE`, `DIPLOMATIC_PROPOSAL`, `ESCORT_REQUEST`, `SECURITY_WARNING`, `ULTIMATUM`, `CEASEFIRE_PROPOSAL`, `TREATY_OFFER`).
- Map bilateral dyads to explicit `GeopoliticalState` (`PEACE`, `TRADE_FRICTION`, `SANCTIONS_EMBARGO`, `MOBILIZATION_DETERRENCE`, `BLOCKADE_STANDOFF`, `LIMITED_CONFLICT`, `ALLIANCE_WAR`, `CEASEFIRE`, `RECONSTRUCTION`).
- Model military readiness, mobilization, naval escorts, war exhaustion, defense budget impact, and ceasefire/reconstruction de-escalation.

## Phase 5: Environmental & Climate Shocks (`sim/environment.ts`)
- Add configurable `EnvironmentalEvent` system (drought, flooding, extreme weather, water shortage, infrastructure disruption) affecting agricultural/grain output, port/chokepoint capacity, and cascading into prices and domestic stability.

## Phase 6 & 7: Worker, Store & Dashboard Expansion (`src/`, `ui/`)
- Extend `src/sim.worker.ts` and `src/store.ts` with `INTERVENE` (manual chokepoint closure, drought, sanction, demand surge), `RESET` with custom seed, and experiment batch execution.
- Preserve the declassified briefing-room aesthetic while extending:
  - `HUD.tsx`: Reset, Seed input, Intervention drawer toggle, Global macro indicators.
  - `CountryDossier.tsx`: Overview, Economy, Resources (all 6 commodities), Military, Diplomacy, Domestic Conditions, Baseline vs Simulated tag.
  - `RightBriefingPanel.tsx`: Add Military/Diplomacy/Experiment summary & CSV/JSON export without cluttering layout.

## Phase 8–10: Scenarios S1–S6, Experiment Framework, Testing & Docs
- Ensure all 6 research scenarios (S1–S6) are runnable in UI and headless CLI.
- Extend `sim/runner.ts` with multi-seed statistical summaries (mean, median, std, 95% CI, min, max, recovery time) and JSON/CSV exports.
- Add invariant tests (`tests/invariants.test.ts`), scale benchmarks, and complete all required `docs/*.md` files.
