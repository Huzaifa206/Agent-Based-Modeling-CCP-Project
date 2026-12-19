# PARAMETERS.md — GEOSIM

Complete parameter registry. Status: **sourced** = derived from a cited publication; **assumed** = justified proxy or design choice.

## Simulation Core

| Parameter | Value | Unit | Source | Status |
|---|---|---|---|---|
| Time step | 7 | days/tick | Design spec | assumed |
| Softmax temperature | 1.2 | utility units | Quantal response equilibrium convention | assumed |
| Decision noise σ | 0.15 | utility units | Calibration | assumed |
| Stockpile low-cover threshold | 30 | days | IEA emergency threshold | sourced |
| Stockpile target-cover | 90 | days | IEA SPR 90-day standard | sourced |
| Stockpile max weekly release | 12% | fraction/week | Proxy from IEA SPR release rates | assumed |

## Gravity Model

| Parameter | Value | Unit | Source | Status |
|---|---|---|---|---|
| α (exporter GDP elasticity) | 0.85 | — | Head & Mayer (2014) | sourced |
| β (importer GDP elasticity) | 0.82 | — | Head & Mayer (2014) | sourced |
| γ (distance elasticity) | 0.92 | — | Disdier & Head (2008) | sourced |
| δ_FTA | 0.48 | log-pts | Baier & Bergstrand (2007) | sourced |
| δ_border | 0.55 | log-pts | Head & Mayer (2014) | sourced |
| δ_lang | 0.35 | log-pts | Head & Mayer (2014) | sourced |

## Commodity Markets — Crude Oil

| Parameter | Value | Unit | Source | Status |
|---|---|---|---|---|
| Reference price | 550 | USD/t (~$75/bbl) | EIA Brent baseline | sourced |
| Demand elasticity | −0.07 | — | Caldara, Cavallo & Iacoviello (2019) | sourced |
| Supply elasticity | 0.05 | — | Caldara et al. (2019) | sourced |
| Price inertia | 0.45 | /week | Weekly clearing speed proxy | assumed |
| Logit β | 0.012 | 1/(USD/t) | Armington-logit calibration | assumed |
| Long-term contract share | 0.25 | fraction | Crude term-contract proxy | assumed |
| Base freight | 3.2 | USD/t per 1000km | UNCTAD VLCC freight proxy | assumed |
| Base insurance rate | 0.0025 | fraction of value | JWC marine proxy | assumed |

## Commodity Markets — LNG

| Parameter | Value | Unit | Source | Status |
|---|---|---|---|---|
| Reference price | 624 | USD/t (~$12/MMBtu) | EIA/GIIGNL JKM baseline | sourced |
| Demand elasticity | −0.10 | — | IEA Global Gas Security Review | sourced |
| Supply elasticity | 0.04 | — | Liquefaction-constrained proxy | assumed |
| Price inertia | 0.40 | /week | Weekly LNG spot clearing proxy | assumed |
| Logit β | 0.009 | 1/(USD/t) | Armington-logit calibration | assumed |
| Long-term contract share | 0.65 | fraction | GIIGNL Annual Report 2023 | sourced |
| Base freight | 5.5 | USD/t per 1000km | Cryogenic charter proxy | assumed |
| Base insurance rate | 0.003 | fraction of value | Marine LNG cargo proxy | assumed |

## Commodity Markets — Grain

| Parameter | Value | Unit | Source | Status |
|---|---|---|---|---|
| Reference price | 245 | USD/t | UN FAO/IGC benchmark | sourced |
| Demand elasticity | −0.14 | — | Roberts & Schlenker (2013) AER | sourced |
| Supply elasticity | 0.03 | — | Roberts & Schlenker (2013) | sourced |
| Price inertia | 0.35 | /week | Weekly grain futures transmission | assumed |
| Logit β | 0.015 | 1/(USD/t) | Armington-logit calibration | assumed |
| Long-term contract share | 0.15 | fraction | State-to-state grain tender share | assumed |
| Base freight | 2.8 | USD/t per 1000km | IGC Panamax dry-bulk proxy | assumed |
| Base insurance rate | 0.002 | fraction of value | Dry-bulk marine proxy | assumed |

## Solver

| Parameter | Value | Unit | Source | Status |
|---|---|---|---|---|
| Max iterations | 15 | — | Numerical convergence cap | assumed |
| Convergence tolerance | 0.5 | kt/week | Residual threshold | assumed |
| Sanction leakage share | 0.35 | fraction | Transshipment/dark-fleet proxy | assumed |
| Sanction leakage surcharge | 45 | USD/t | Shadow fleet premium proxy | assumed |
| Risk premium per hostility point | 0.35 | USD/t per point | Political risk spread proxy | assumed |
| Contract break sanction threshold | 0.70 | 0–1 | Design spec (long-term contracts break only under severe sanctions) | assumed |
| Detour freight multiplier | 0.12 | per 1000km | UNCTAD fleet-absorption proxy | assumed |

## Relations

| Parameter | Value | Unit | Source | Status |
|---|---|---|---|---|
| Baseline drift rate | 0.03 | /week | Slow mean-reversion proxy | assumed |
| Single-incident grievance decay | 0.015 | /week | Acute shock decay proxy | assumed |
| Repeated grievance decay | 0.045 | /week | Chronic friction adaptation proxy | assumed |
| Alliance activation threshold | 0.60 | 0–1 | Design spec | assumed |
| Mediation success base probability | 0.35 | — | Scaled by trust | assumed |

## Freight & Insurance

| Parameter | Value | Unit | Source | Status |
|---|---|---|---|---|
| Fleet absorption detour coefficient | 0.45 | — | Vessel-day proxy for detour length | assumed |
| Fleet absorption chokepoint coefficient | 0.32 | — | Queuing/waiting time proxy | assumed |
| Crude logistics surcharge ratio | 0.22 per unit absorption | — | Landed cost pass-through proxy | assumed |
| Grain logistics surcharge ratio | 0.14 per unit absorption | — | Lower sensitivity for dry bulk | assumed |
