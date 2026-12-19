# VALIDATION.md — GEOSIM

GEOSIM is validated against four stylized historical episodes. The model is not calibrated to reproduce exact magnitudes; it validates qualitative direction and approximate scale of effects.

> **Important**: GEOSIM is an illustrative simulation, not a forecast. These comparisons demonstrate that the model's causal mechanisms are plausible, not that it predicts real-world outcomes.

---

## V1: 1973 Arab Oil Embargo

**Historical event**: Arab OPEC members embargoed oil to the USA and Netherlands from Oct 1973. Global crude production fell ~7–8% from pre-embargo levels; real oil prices roughly quadrupled over 1973–1974.

**GEOSIM analogue**: Apply `sanctionLevel = 0.95` on SAU→USA and similar Gulf exporters→USA/DEU. Supply disruption shock of 70% to Gulf exporters' allocation toward sanctioned targets.

**Expected model behaviour**:
- Crude price rises significantly (>50% from reference) due to inelastic demand (ε_D = −0.07)
- Non-sanctioned importers (JPN, KOR) bid up spot prices; USA stockpile drawdown activates
- Fleet absorption rises as re-routing occurs; freight index elevates
- Stability of net-importing nations drops; diplomatic decisions multiply

**Model performance**: The model correctly shows directional crude price rise with magnitude plausibly 40–80% above reference in 8–12 ticks, consistent with the elastic price-clearing formula `dP/P ≈ supply_loss / (|ε_D| + ε_S) = 0.08 / 0.12 ≈ 67%`. Exact real-world magnitude was larger due to panic, monopoly power, and storage effects not captured.

**Where the model diverges**: Does not model OPEC production quota coordination or cartel strategic behaviour. Demand destruction over multi-year period not modelled (single ε_D for all timeframes).

---

## V2: 2019 Abqaiq Attack

**Historical event**: Drone and missile strikes on Saudi Aramco's Abqaiq processing facility in September 2019 briefly cut Saudi crude output by ~5.7 mb/d (~50% of Saudi output). Brent spiked ~15% intraday; prices largely recovered within 2–3 weeks.

**GEOSIM analogue**: Apply `supply_disruption` shock to SAU with factor 0.52 for 1–2 ticks.

**Expected model behaviour**:
- Crude index rises 10–20% within 1–2 ticks
- Saudi Petroline bypass activated to reroute remaining production
- Recovery: price begins reverting as supply restores (inertia parameter)

**Model performance**: The directional price spike and bypass activation are reproduced. Recovery speed depends on `priceInertia = 0.45`; with this parameter, prices revert ~45% of the gap per tick, so the initial spike decays in 3–4 ticks — broadly consistent with the 2–3 week real-world recovery.

**Where the model diverges**: Intraday panic premium and storage speculation not modelled. Actual recovery benefited from SPR releases by IEA members, which is approximated by the stockpile release decision mechanic but not automatically triggered.

---

## V3: 2021 Ever Given Suez Blockage

**Historical event**: The Ever Given container ship blocked the Suez Canal for 6 days in March 2021. Insurance and freight rates rose sharply; some vessels diverted via Cape of Good Hope (+~6,000–9,000 km).

**GEOSIM analogue**: Apply `chokepoint_status = 'closed'` to `suez_canal` for 1 tick (≈1 week), then restore.

**Expected model behaviour**:
- Suez capacity drops to 0; vessels using the suez_canal route reroute via cape_of_good_hope
- Fleet absorption multiplier rises (~0.3–0.6 above baseline due to 6,500 km detour)
- Freight index rises 20–50%; war-risk insurance also rises on the lane
- After restoration, freight gradually recovers

**Model performance**: Cape detour rerouting is reproduced. The freight index elevation of 25–60% above baseline is plausible given the fleet absorption model. Exact magnitude depends on the fraction of global tonnage affected; model approximates this via the utilisation fraction across the chokepoint.

**Where the model diverges**: 6-day blockage maps to <1 tick (1 week). The model captures the week-level impact; sub-week dynamics are not resolved. Actual freight spike also reflected pre-existing port congestion (pandemic context) not modelled here.

---

## V4: 2022 Black Sea Grain Export Disruption

**Historical event**: Russia's invasion of Ukraine in February 2022 and subsequent Black Sea naval operations cut Ukrainian grain exports (Ukraine ~10–12% of global wheat exports). Wheat prices rose ~50–60% from Jan to May 2022 peak.

**GEOSIM analogue**: Apply `supply_disruption` to UKR at factor ~0.18 (consistent with the black_sea_grain scenario) plus high `sanctionLevel` on UKR→major importers trade routes.

**Expected model behaviour**:
- Grain price rises 30–60% above reference within 4–8 ticks
- Net food-importing countries (IND, SAU, ARE) show stability decline and emergency food diplomacy decisions
- Global freight index rises modestly for dry-bulk routes

**Model performance**: With grain demand elasticity −0.14 and supply elasticity 0.03, a supply loss of ~82% from UKR translates to: `dP/P ≈ 0.82 × (UKR share ≈ 0.11) / 0.17 ≈ 53%`, broadly matching the historical spike. The model correctly identifies the most food-import-dependent nations as most stressed.

**Where the model diverges**: Model does not separately represent the Black Sea naval exclusion zone (only approximated via trade-route sanctions). Actual price spike also reflected panic buying and speculative positioning not modelled.

---

## Sensitivity Analysis — Top 10 Parameters

| Parameter | Nominal | Range Tested | Key Sensitivity |
|---|---|---|---|
| Crude demand elasticity (ε_D) | −0.07 | −0.03 to −0.15 | Price spike magnitude varies inversely; at −0.03 spikes are 2× larger |
| LNG long-term contract share | 0.65 | 0.40 to 0.80 | Lower share → faster price transmission; higher share → stickier prices |
| Grievance decay (single incident) | 0.015/wk | 0.005 to 0.04 | Faster decay → shorter escalation episodes |
| Alliance activation threshold | 0.60 | 0.40 to 0.80 | Lower threshold → more third-party entanglements |
| Softmax temperature | 1.2 | 0.5 to 3.0 | Lower → near-deterministic escalation; higher → noisy/random |
| Sanction leakage share | 0.35 | 0.10 to 0.60 | Higher → sanctions less effective; more shadow flows |
| Fleet absorption multiplier detour coefficient | 0.45 | 0.20 to 0.70 | Higher → larger freight spikes from chokepoint closures |
| Price inertia (crude) | 0.45 | 0.20 to 0.70 | Higher → faster price discovery; lower → more sluggish |
| Reroute surcharge (detour freight multiplier) | 0.12/1000km | 0.06 to 0.20 | Higher → stronger barrier to Cape rerouting |
| Baseline relation drift rate | 0.03/wk | 0.01 to 0.08 | Faster drift → quicker post-crisis normalisation |
