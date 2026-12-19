# Scenario Descriptions — GeoSim-ABM (S1–S6 + Legacy Presets)

All scenarios run on the live `SimulationEngine` with deterministic seeded RNG (`xoshiro128**`).

| ID | File | Scope | Purpose |
|---|---|---|---|
| `s1_baseline` | `scenarios/s1_baseline.json` | 26 nations | Stable free-trade baseline with open chokepoints and zero scheduled shocks. |
| `s2_demand_surge` | `scenarios/s2_demand_surge.json` | 26 nations | Global demand surge: crude +18% (t2), LNG +20% (t3), semiconductors +25% (t4). |
| `s3_climate_crisis` | `scenarios/s3_climate_crisis.json` | 26 nations | Drought in UKR (t2), flooding in BRA (t3), drought restricting Panama Canal (t4), water shortage in IND (t5). |
| `s4_multi_chokepoint` | `scenarios/s4_multi_chokepoint.json` | 26 nations | Strait of Hormuz closed (t2) + Bab el-Mandeb restricted (t3) with US–IRN rivalry & sanctions. |
| `s5_adaptive_resilience` | `scenarios/s5_adaptive_resilience.json` | 26 nations | Hormuz restriction (t2) & sanctions (t4), then phased mediation easing (t12) and full reopening (t18). |
| `s6_friendshoring` | `scenarios/s6_friendshoring.json` | 26 nations | Elevated US–CHN tariffs (35%→45%), EU–RUS sanctions, allied FTAs, and Taiwan Strait restriction (t3). |

Legacy 12-nation scenarios (`hormuz_closure`, `taiwan_strait`, `red_sea`, `black_sea_grain`, `sandbox`) are fully preserved.
