# Agent Specifications — GeoSim-ABM

## 1. Sovereign Nation Agents (`CountryState`, 26 nations)
- **Identity**: `iso3`, `name`, `capital`, `centroid`, `region`, `archetype` (`HegemonSeeking`, `Revisionist`, `StatusQuoDefender`, `NeutralTrader`, `Isolationist`, `HawkishHostile`, `Dove`, `ExportPragmatist`).
- **Economy**: `gdpUsdBillions`, `gdpGrowthAnnual`, `debtToGdp`, `fxReservesUsdBillions`, `tradeBalanceUsdBillions`, `industrialCapacity`, `economicResilience`, `inflationRate`, `currencyPressure`, `fiscalBuffer`.
- **Resources (6 commodities)**: `crude`, `lng`, `grain`, `natural_gas`, `fertilizer`, `semiconductors` — each tracking `productionWeekly`, `baselineDemandWeekly`, `actualSupplyWeekly`, `unmetDemandWeekly`, `stockpiles`, `stockpileCapacity`, and `daysOfCover`.
- **Domestic Conditions**: `populationMillions`, `unemploymentRate`, `foodAffordability`, `socialUnrest`, `govApproval`, `stability`, `warExhaustion`.
- **Military**: `air`, `naval`, `land`, `readiness`, `mobilization`, `logisticsCapacity`, `defenseExpenditureUsdB`, `counterCapability`.
- **Diplomacy**: `diplomaticInfluence`, `reputation`, `controls`, directed `DyadRelation` matrix with `trust`, `score`, `grievance`, `sanctionLevel`, `tariffRate`, `fta`, `allianceStrength`, and `geopoliticalState`.
- **Dynamic Adaptation**: Under sustained high `warExhaustion > 65` or low `stability < 38`, nation agents adapt their archetype (e.g., toward `ExportPragmatist` or `Isolationist`).

## 2. Transportation & Infrastructure Agents (`sim/agents.ts`)
- **Cargo Vessel Agents (`VesselAgent`)**: derived from top active bilateral trade flows; carry `cargoKt`, `capacityKt`, Dijkstra `waypoints` from `trade/maritimeGraph.ts`, `etaTicks`, `chokepointsTraversed`, `riskExposure`, and `status` (`en_route`, `rerouted`, `delayed`, `arrived`).
- **Aircraft Agents (`AircraftAgent`)**: derived from high-value semiconductor trade corridors.
- **Naval Task Force Agents (`NavalTaskForceAgent`)**: deployed at strategic and disrupted chokepoints with missions (`patrol`, `escort`, `deterrence`, `blockade`) and live `readiness`.
- **Port Authority Agents (`PortAuthorityAgent`)**: 10 major global ports (Ras Tanura/Yanbu, Fujairah, Singapore, Shanghai, Rotterdam, Houston, Yokohama, Busan, Mumbai, Port Said) with throughput-driven `congestionIndex` and status (`normal`, `congested`, `disrupted`).
