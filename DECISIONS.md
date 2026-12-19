# GEOSIM Architectural & Modeling Decisions

This document records every modeling, architectural, and parameter choice made during the development of GEOSIM, along with its justification.

## Milestone 1: Headless Simulation Core

### D-001: Project Layout & Module Boundaries
- **Choice**: Top-level directories `sim/`, `trade/`, `data/`, `render/`, `audio/`, `narrative/`, `ui/`, `scenarios/`, `sprites/`, `docs/`, `tests/` mapped via TypeScript path aliases (`@sim/*`, `@trade/*`, etc.).
- **Justification**: Matches Section 4 architecture directly and ensures `sim/` and `trade/` have zero DOM/WebGL imports so they run identically in Node (Vitest, headless experiment runner) and browser Web Workers.

### D-002: Deterministic Seeded RNG (`xoshiro128**`)
- **Choice**: Implemented pure TypeScript `xoshiro128**` seeded via SplitMix32 from either a 32-bit integer or FNV-1a hashed string seed.
- **Justification**: Zero external dependencies, 128-bit state space, high statistical quality, exact bit-level reproducibility across Node v24 and browser V8 engines over 500+ ticks.

### D-003: Single Centralized Parameter Config (`sim/config.ts`)
- **Choice**: All model parameters live in `DEFAULT_SIM_CONFIG` with explicit `value`, `unit`, `source`, and `status` (`'sourced' | 'assumed'`).
- **Justification**: Enforces Section 16 scientific rigor and allows `docs/PARAMETERS.md` to mirror the exact runtime config used by the simulation and sensitivity sweeps.

### D-004: Time Step & Unit System
- **Choice**: 1 tick = 1 simulated week (52 ticks/year). Commodity flows are tracked in weekly physical volume (`kt/week` for crude/grain, `mcm/week` or `kt_lng/week` — standardized to `kt/week` oil-equivalent / metric kilotons per week so mass/energy balances, stockpiles in `kt`, and days-of-cover `stockpile / (weeklyDemand / 7)` are dimensionally consistent). Prices are USD per metric ton (`$/t` or converted `$/bbl` at 7.33 bbl/t for crude, `$/MMBtu` at 52 MMBtu/t for LNG, `$/t` for wheat).
- **Justification**: Using metric kilotons per week (`kt/week`) across all commodities prevents unit-conversion bugs in the allocation solver while allowing standard market index conversions (`$/bbl`, `$/MMBtu`, `$/t`) in the price and HUD modules.

### D-005: M1 12-Country Subset Selection
- **Choice**: M1 uses a strategically representative 12-country subset: `USA`, `CHN`, `SAU`, `ARE`, `IRN`, `JPN`, `KOR`, `IND`, `DEU`, `GBR`, `RUS`, `UKR`.
- **Justification**: Covers the Strait of Hormuz system (`IRN` controller, `SAU` and `ARE` Gulf exporters with East-West/Yanbu and Habshan-Fujairah pipeline bypasses), major Asian energy importers (`CHN`, `JPN`, `KOR`, `IND`), Western/European importers & security actors (`USA`, `DEU`, `GBR`), and major grain/LNG/pipeline exporters (`USA`, `RUS`, `UKR`). This expands to 60–80 countries in later milestones without changing core engine interfaces.

### D-006: Allocation Solver & Route Selection
- **Choice**: For each `(importer, commodity)`, the solver computes landed cost `C_ij,c` across eligible exporters over the lowest-cost unblocked route (direct sea lane, pipeline bypass, or detour lane like Cape of Good Hope). Long-term contracts preserve a baseline sticky share unless broken by severe sanctions/embargo (`enforcement >= 0.7`) or physical blockage. Remaining and spot demand is allocated via multinomial logit `share_ij ∝ F_ij,c * exp(-beta_c * C_ij,c)` with iterative capacity-constrained overflow redistribution (up to 15 iterations, logging any non-convergence).
- **Justification**: Separates sticky contract flows (LNG/pipeline) from price-elastic spot markets (crude/grain) while guaranteeing convergence and conservation of supply/capacity constraints.

### D-007: Third-Country Sanction Leakage
- **Choice**: When bilateral flow `j -> i` is sanctioned (with enforcement `e in (0, 1)`), direct flow is blocked/reduced by `e`, and up to `(1 - e) * leakageShare` can route through a willing neutral intermediary country `k` (one not sanctioning `j` and with `R[i][k] >= 0` and `R[k][j] >= -10`) at an added transshipment surcharge.
- **Justification**: Captures real-world transshipment/dark-fleet leakage emergently without hard-coding country pairs.

## Milestone 2: Price, Insurance/Freight Contagion & Causal Log

### D-008: Market Clearing & Elasticity-Driven Price Response
- **Choice**: Commodity prices clear weekly via documented short-run demand and supply elasticities (`dP/P = scarcityRatio / (|eps_d| + eps_s) + logisticsSurchargeRatio`) damped by weekly price inertia, logging both the numerical elasticity and academic citation in every `price` causal event.
- **Justification**: Prevents hard-coded price spikes while reproducing realistic asymmetric sensitivity (LNG and grain respond more sharply to unbypassable chokepoint shocks than crude with pipeline bypasses).

### D-009: Fleet Absorption & Second-Order Freight Contagion
- **Choice**: `fleetAbsorptionMultiplier` scales with detour cargo share and chokepoint severity, raising the global freight index and adding logistics cost pressure even on non-disrupted corridors.
- **Justification**: Captures real-world vessel-day absorption when tankers detour around chokepoints or queue outside conflict zones.

## Milestone 3–5: Globe, Natural Earth Geography, Maritime Waypoints & Semantic Zoom

### D-010: Natural Earth Land Rendering via `world-atlas` Equirectangular CanvasTexture + 3D Vector Borders
- **Choice**: Bundled `world-atlas/countries-110m.json` projected via `d3-geo` (`geoEquirectangular`) onto a `2048×1024` dynamic `THREE.CanvasTexture` layered beneath 3D `THREE.LineSegments` borders and coastlines, with polygon `geoContains` raycast hit-testing.
- **Justification**: Eliminates spherical polygon chord-sinking triangulation artifacts across large countries while retaining instant per-tick stress recoloring, crisp vector hairlines at zoom, and exact click-to-select country boundaries without external network dependencies.

### D-011: Maritime Waypoint Graph & Single-Draw-Call Instanced Atlas Sprites
- **Choice**: Created `trade/waypoints.ts` mapping bilateral flows to oceanic corridor waypoints (Arabian Sea, Red Sea, Suez, Cape of Good Hope, Malacca, Gibraltar, Panama) and overland bypass pipelines (`Abqaiq → Yanbu`, `Habshan → Fujairah`). `InstancedAgentLayer` renders up to 3,000 vessels, naval patrols, and air assets in one `THREE.InstancedMesh` shader draw call reading `public/atlas.png` + `public/atlas.json` with automatic LOD (`@16` / `@32` / `@64`).
- **Justification**: Prevents great-circle trade paths from visually cutting across continents, makes pipeline bypasses and Cape detours visually explicit, and sustains 60 fps at scale.

### D-012: Four-Tier Semantic Zoom & Camera-Keyed Web Audio Crossfading
- **Choice**: Camera distance maps to `L0 GLOBAL` (`>=2.05`), `L1 REGION` (`1.55–2.05`), `L2 THEATRE` (`1.22–1.55`), and `L3 PORT` (`<1.22`), progressively revealing naval radar rings, strike trajectories, and 3/4 oblique facility sprites (`facility_*@64`). Camera coordinates and zoom tier drive 500 ms Web Audio ambient zone crossfades (`ocean`, `coast`, `port`, `desert`, `urban`, `industrial`, `polar`) unlocked on first user gesture.
- **Justification**: Keeps global views uncluttered while revealing theatre and port operational detail on zoom, with zero third-party audio dependencies.

## Milestone 7–8: Intelligence UI, Causal Inspector & Multi-Seed Sweep Runner

### D-013: Custom SVG Analytics Panels & Multi-Seed CSV Sweep Mode
- **Choice**: Implemented lightweight custom SVG `TradeSankey`, `TradeMatrix`, `DyadNetwork`, and `ChartsPanel` components matching the declassified briefing-room palette, plus `CausalModal` tracing `traceCausalChain()`. Extended `sim/runner.ts` with `--sweep` for elasticity/logit Monte Carlo CSV exports.
- **Justification**: Avoids third-party UI/charting styling clashes (forbidden gradients/pills) while providing quantitative analytical tools and reproducible headless sweep outputs.

