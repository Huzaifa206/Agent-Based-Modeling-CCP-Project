# ODD Protocol — GEOSIM Agent-Based Geopolitical Trade Simulation

> *Illustrative simulation. Not a forecast.*

## Overview

### Purpose
GEOSIM models the emergence of geopolitical trade disruptions, conflict escalation, and supply-chain contagion from agent decisions and bilateral network effects. The core lesson: a single chokepoint closure, sanction, or alliance shift cascades through shipping, prices, insurance, importers, domestic politics, and diplomacy.

### Entities, State Variables, and Scales

**Country Agents (N = 12–80)**
- Identity: ISO-3166 code, name, centroid, region, archetype (HegemonSeeking | Revisionist | StatusQuoDefender | NeutralTrader | Isolationist | HawkishHostile | Dove | ExportPragmatist)
- Economy: GDP (USD bn), population (M), sector shares, currency pressure, fiscal buffer, inflation rate
- Energy & Commodities: weekly production and demand (kt/week) for crude, LNG, grain; stockpile (kt) and capacity; days of cover
- Military: abstract air/naval/land indices (0–100), counter-capability per chokepoint type
- Stability: index (0–100) driven by inflation, unmet demand, and fuel/food shocks
- Control: set of chokepoints with control strength (0–1)
- Relations: directed matrix score (−100 to +100) for each pair, with trust, grievance, rivalry, alliance strength, FTA, tariff rate, sanction level

**Dyadic Relations**
- Directed relation R[i→j]: score, baseline, trust, grievance (single/repeated), rivalry flag, alliance strength, FTA, tariff rate, sanction level, highest escalation rung, current rung, at-war flag

**Chokepoints (N = 10–13)**
- Status: open | harassed | restricted | closed
- Capacity fraction (0–1), base weekly capacity (kt/week), risk index (0–1), war-risk premium, controller, incident count

**Pipeline Bypasses**
- Weekly capacity (kt/week), utilized volume, operational flag, outage risk, tariff surcharge

**Commodity Markets (N = 3)**
- Crude oil, LNG, grain; with current price (USD/t), reference price, index value, global supply/demand/unmet demand

**Bilateral Flows**
- Directed edge per (exporter, importer, commodity, route): allocated volume (kt/week), contract vs. spot share, leakage, landed cost, freight, insurance, chokepoints traversed

**Scales**
- Time: 1 tick = 1 simulated week
- Space: global, with geographic centroids and great-circle route geometry
- Population: country-level aggregates only

---

## Design Concepts

**Emergence**
No outcome is scripted. Tanker rerouting, price spikes, stockpile drawdowns, diplomatic escalation chains, and alliance activation all emerge from individual agent utility calculations, bilateral relation dynamics, and network-level supply allocation.

**Adaptation**
Country agents adapt decision weights implicitly through the softmax temperature and archetype utility function. Stockpile build/release, trade rerouting, and tariff changes are all reactive policy decisions taken each tick.

**Objectives**
Each agent maximises a utility function weighted by archetype:
`U = w_security·security_gain + w_econ·economic_gain − w_cost·economic_loss + w_stab·stability_effect + w_alliance·alliance_obligation + ε`
where ε ~ N(0, σ_noise) is seeded Gaussian noise.

**Learning**
No explicit learning. The softmax choice rule with temperature T produces bounded rationality; lower T approaches best-response, higher T approaches random.

**Prediction**
Agents do not form explicit expectations beyond one tick. Stockpile policy uses a single-period cover-day heuristic against reference price.

**Sensing**
Agents observe: own state fully; chokepoint status globally; market prices globally; bilateral relations with all counterparts; recent causal event log.

**Interaction**
Direct: bilateral trade flows, sanctions, tariffs, diplomacy, and strikes.
Indirect: trade-network externalities (supply shortage propagation, insurance premium contagion, freight rate increases).

**Stochasticity**
Seeded xoshiro128** RNG controls all stochastic elements. Same seed + config ⟹ identical trajectory over 500+ ticks (determinism test asserts this).

**Collectives**
No formal coalitions, but alliances activate conditionally when an ally is attacked and alliance strength exceeds the activation threshold.

**Observation**
Snapshots published every tick: country state, dyadic relations, flows, markets, chokepoints, and causal event log.

---

## Details

### Initialization
1. Country states loaded from `data/countries.ts` (EIA, GIIGNL, UN FAO public aggregates; illustrative proxies where noted).
2. Chokepoints and pipeline bypasses from `data/chokepoints.ts`.
3. Dyadic relations seeded from `data/relations.ts`; scenario overrides applied.
4. Gravity-model trade priors calibrated so total volume per commodity matches min(global supply, global demand).
5. Tick-0 trade allocation run to produce initial snapshot.

### Input Data
See `docs/DATA_SOURCES.md` and `sim/config.ts` for all parameter values, sources, and status (sourced/assumed).

### Submodels

**Gravity Prior (bilateral trade baseline)**
`F_ij,c = k_c · (GDP_i^α · GDP_j^β) / dist_ij^γ · exp(δ_FTA·FTA_ij + δ_border·border_ij + δ_lang·lang_ij)`
Coefficients from Head & Mayer (2014) meta-analysis. k_c calibrated to match total commodity volume.

**Allocation Solver**
Multinomial logit: `share_ij ∝ F_ij,c · exp(−β_c · C_ij,c)`, where C_ij,c = price + freight + insurance + tariff + risk premium + bypass tariff + leakage surcharge.
Phase 1: sticky long-term contracts. Phase 2: iterative capacity-constrained redistribution (≤15 iterations). Third-country sanction leakage modelled explicitly.

**Price Clearing**
`dP/P = scarcity_ratio / (|ε_D| + ε_S) + logistics_surcharge_ratio`, damped by weekly inertia parameter. Elasticities sourced from Caldara et al. (2019) for crude, GIIGNL/IEA for LNG, Roberts & Schlenker (2013) for grain.

**Freight and Insurance**
Freight: `base_rate × (dist/1000) × congestion_multiplier`. Fleet absorption multiplier = 1 + detour_ratio × 0.45 + chokepoint_severity × 0.32. War-risk insurance = cargo_value × (base_rate + war_premium_add + risk_index × 0.015).

**Relation Dynamics**
Score drifts toward baseline at 3%/week, suppressed during conflict. Grievance decays asymmetrically: acute shocks at 1.5%/week, chronic friction at 4.5%/week. Alliance chains activate on attack above threshold.

**Escalation**
Rung transitions are probabilistic via softmax decision rule: rhetoric → sanctions → tariffs → naval harassment → chokepoint disruption → limited strikes → open conflict. Each transition driven by grievance, relative military strength, ally deterrence, and economic cost.

**Stability**
`Δstability = −(unmet_crude_frac × 3 + unmet_grain_frac × 4.5 + imported_inflation × 8 + low_cover_stress) + 0.15/week`

### Scheduling
Per tick (sequential):
1. Apply scheduled scenario shocks
2. Step dyadic relations (drift, grievance decay, alliance activation)
3. Country decisions in ISO-alphabetical order (deterministic)
4. Trade allocation solver
5. Commodity balance and stockpile update
6. Elastic price clearing + freight/insurance contagion (M2 module)
7. Stability and inflation update
8. Publish snapshot
