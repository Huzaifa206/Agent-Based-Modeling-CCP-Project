# DATA_SOURCES.md — GEOSIM

All data sources used in GEOSIM. Items marked **[PROXY]** use a public aggregate or illustrative estimate calibrated to the stated source; items marked **[SOURCED]** are drawn directly from the named publication.

## Geography
| Dataset | Source | License | Version |
|---|---|---|---|
| Land polygons | Natural Earth 1:50m | Public Domain | ne_50m_admin_0_countries |
| Maritime boundaries | Natural Earth | Public Domain | ne_50m_marine_polys |
| Coastlines | Natural Earth | Public Domain | ne_50m_coastline |
| Country centroids | Natural Earth + manual verification | Public Domain | — |

## Bilateral Trade
| Dataset | Source | License | Notes |
|---|---|---|---|
| Bilateral trade flows (HS codes) | CEPII BACI 2022 / UN Comtrade API | CC-BY / UN terms | [PROXY] Aggregated to 12-country M1 subset; full calibration planned M5+ |
| Aggregate bilateral trade check | IMF DOTS 2023 | IMF Public Data | [PROXY] Used for sanity checks on major trading pairs |
| Tariff rates | World Bank WITS MFN applied tariffs 2022 | World Bank Open Data | [PROXY] Representative bilateral averages |
| FTA membership | World Bank WITS Preferential Tariff 2022 | World Bank Open Data | [SOURCED] Binary FTA flag per pair |

## Energy
| Dataset | Source | License | Notes |
|---|---|---|---|
| Crude oil production & consumption | EIA International Energy Statistics 2023 | Public Domain | [PROXY] Converted to kt/week |
| LNG trade volumes | GIIGNL Annual Report 2023 | Proprietary (public summary) | [PROXY] From published annual totals |
| LNG long-term contract share (~65%) | GIIGNL 2023 | Proprietary (public summary) | [SOURCED] |
| Pipeline gas flows | EIA / IEA estimates | Public | [PROXY] |
| Chokepoint transit volumes | EIA World Oil Transit Chokepoints 2023 | Public Domain | [SOURCED] mb/d converted to kt/week |
| Pipeline bypass capacities | EIA / IEA / UNCTAD | Public | [PROXY] Saudi Petroline 5 mb/d; UAE ADCOP 1.5 mb/d |

## Food & Agriculture
| Dataset | Source | License | Notes |
|---|---|---|---|
| Grain trade flows | UN FAO Food Balance Sheets 2021 | CC-BY | [PROXY] |
| Grain reference price | IGC / UN FAO FPMA | Public | [SOURCED] ~$245/t milling wheat |
| Demand elasticity (grain) | Roberts & Schlenker (2013), AER | Academic | [SOURCED] |

## Shipping & Freight
| Dataset | Source | License | Notes |
|---|---|---|---|
| Maritime freight rates (proxy) | UNCTAD Review of Maritime Transport 2023 | Public | [PROXY] No proprietary AIS data used |
| War-risk insurance baseline | Joint War Committee listed area proxy | Public summary | [PROXY] |

## Macroeconomy
| Dataset | Source | License | Notes |
|---|---|---|---|
| GDP | World Bank WDI 2023 | CC-BY | [SOURCED] |
| Population | World Bank WDI 2023 | CC-BY | [SOURCED] |
| Sector shares | World Bank WDI 2023 | CC-BY | [SOURCED] |

## Elasticity Parameters
| Parameter | Value | Source | Status |
|---|---|---|---|
| Crude demand elasticity | −0.07 | Caldara, Cavallo & Iacoviello (2019); Kilian (2022) | sourced |
| Crude supply elasticity | 0.05 | Caldara et al. (2019) | sourced |
| LNG demand elasticity | −0.10 | IEA Global Gas Security Review | sourced |
| Grain demand elasticity | −0.14 | Roberts & Schlenker (2013) AER | sourced |
| Grain supply elasticity | 0.03 | Roberts & Schlenker (2013) | sourced |
| Gravity α (exporter GDP) | 0.85 | Head & Mayer (2014) | sourced |
| Gravity β (importer GDP) | 0.82 | Head & Mayer (2014) | sourced |
| Gravity γ (distance) | 0.92 | Disdier & Head (2008) | sourced |
| Gravity δ_FTA | 0.48 | Baier & Bergstrand (2007) | sourced |

## Proprietary Data NOT Used
- Real-time AIS vessel tracking (commercial products only)
- Classified intelligence or military assessments
- Non-public bilateral trade micro-data
