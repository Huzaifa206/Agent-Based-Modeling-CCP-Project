# Methodology — GeoSim-ABM

## Research Approach
GeoSim-ABM uses an iterative, deterministic Agent-Based Modeling (ABM) methodology built on the existing TypeScript/Vite/React/Three.js prototype. Each weekly tick executes a fixed, documented update order with seeded `xoshiro128**` PRNG so every trajectory is exactly reproducible for a given `(scenario, seed, config)`.

## Data Classification
All model inputs are separated into:
1. **Verified Baseline Aggregates**: macro GDP, population, chokepoint capacities, and elasticity priors (EIA, World Bank WDI, GIIGNL, UN FAO, Head & Mayer 2014).
2. **Derived Values**: baseline `natural_gas`, `fertilizer`, and `semiconductors` flows derived from industrial/agricultural structure when not explicitly populated.
3. **Illustrative Proxies**: military capability indices (`0–100`), stability scores, and exact stockpile capacities marked `illustrative: true`.
4. **Experimental Parameters**: scenario shocks, tariffs, sanctions, and environmental severities defined in `scenarios/*.json` and `sim/config.ts`.
5. **Generated Simulation Outputs**: weekly flows, prices, vessel routes, messages, and event logs produced strictly by `SimulationEngine`.

## Validation Strategy
- Structural invariant testing (`tests/invariants.test.ts`): non-negative inventories, bounded trust `[0,1]`, bounded prices, Dijkstra avoidance of closed chokepoints.
- Bit-level determinism (`tests/determinism.test.ts`): identical snapshot and event log over 500 ticks.
- Stylized-fact checks against historical shocks (`docs/VALIDATION.md`): Hormuz/Red Sea rerouting, Black Sea grain shocks.
- Multi-seed parameter sweeps (`sim/runner.ts --sweep`): CSV outputs for sensitivity analysis.
