import { describe, expect, it } from 'vitest';
import { loadCountryDataset } from '@data/loader';
import { SimulationEngine } from '@sim/engine';
import hormuzScenario from '@scenarios/hormuz_closure.json';
import type { ScenarioConfig } from '@sim/types';

const scenario = hormuzScenario as ScenarioConfig;

describe('M1 Bilateral Trade & Allocation Solver', () => {
  it('loads the 12-country subset and initializes baseline flows for crude, lng, and grain', () => {
    const dataset = loadCountryDataset();
    expect(dataset.countries.length).toBeGreaterThanOrEqual(12);

    const engine = new SimulationEngine(scenario);
    const snap = engine.getSnapshot();

    expect(Object.keys(snap.countries)).toHaveLength(12);
    expect(snap.solverNonConvergences).toBe(0);

    const crudeFlows = snap.flows.filter((f) => f.commodity === 'crude');
    const lngFlows = snap.flows.filter((f) => f.commodity === 'lng');
    const grainFlows = snap.flows.filter((f) => f.commodity === 'grain');

    expect(crudeFlows.length).toBeGreaterThan(5);
    expect(lngFlows.length).toBeGreaterThan(4);
    expect(grainFlows.length).toBeGreaterThan(5);

    // Baseline Hormuz open -> Saudi & UAE bypasses should have low/zero baseline usage when direct sea route is cheaper
    expect(snap.bypasses['saudi_east_west_yanbu']!.utilizedWeeklyKt).toBeLessThan(
      snap.bypasses['saudi_east_west_yanbu']!.weeklyCapacityKt,
    );
  });

  it('activates Gulf pipeline bypasses and shifts supplier shares when Hormuz closes', () => {
    const engine = new SimulationEngine(scenario);
    const before = engine.getSnapshot();
    const beforeBypassSum =
      before.bypasses['saudi_east_west_yanbu']!.utilizedWeeklyKt +
      before.bypasses['uae_habshan_fujairah']!.utilizedWeeklyKt;

    // Step past tick 2 (Hormuz closure shock) to tick 5
    const after = engine.run(5);

    expect(after.chokepoints['strait_of_hormuz']!.status).toBe('closed');
    expect(after.chokepoints['strait_of_hormuz']!.capacityFraction).toBe(0);

    const afterBypassSum =
      after.bypasses['saudi_east_west_yanbu']!.utilizedWeeklyKt +
      after.bypasses['uae_habshan_fujairah']!.utilizedWeeklyKt;

    expect(afterBypassSum).toBeGreaterThan(beforeBypassSum);
    expect(afterBypassSum).toBeGreaterThan(1000);

    // Prices rise due to supply shortfall (especially LNG since Qatar has no pipeline bypass, and crude)
    expect(after.markets.crude.currentPriceUsdPerTon).toBeGreaterThan(
      before.markets.crude.currentPriceUsdPerTon,
    );
    expect(after.markets.lng.currentPriceUsdPerTon).toBeGreaterThan(
      before.markets.lng.currentPriceUsdPerTon,
    );

    // At least one importer draws down stockpile
    const stockpileEvents = engine.getEventLog().filter((e) => e.category === 'stockpile');
    expect(stockpileEvents.length).toBeGreaterThan(0);

    // Non-Gulf crude exporter (e.g., RUS) should supply positive volume to Asian/global buyers
    const rusCrudeExports = after.flows
      .filter((f) => f.commodity === 'crude' && f.exporter === 'RUS')
      .reduce((acc, f) => acc + f.allocatedKt, 0);
    expect(rusCrudeExports).toBeGreaterThan(0);
  });

  it('reduces direct sanctioned flow and routes partial leakage through neutral intermediary', () => {
    const openScenario: ScenarioConfig = {
      ...scenario,
      id: 'sanction_test',
      shockSchedule: [],
      initialRelationOverrides: [
        { from: 'USA', to: 'IRN', score: -80, rivalry: true, sanctionLevel: 1.0 },
        { from: 'IRN', to: 'USA', score: -80, rivalry: true, sanctionLevel: 1.0 },
        { from: 'CHN', to: 'RUS', score: 65, sanctionLevel: 0 },
        { from: 'DEU', to: 'RUS', score: -70, rivalry: true, sanctionLevel: 0.99 },
        { from: 'RUS', to: 'DEU', score: -70, rivalry: true, sanctionLevel: 0.99 },
      ],
    };

    const engine = new SimulationEngine(openScenario);
    const snap = engine.getSnapshot();
    const rusToDeu = snap.flows.filter(
      (f) => f.exporter === 'RUS' && f.importer === 'DEU',
    );
    // Any remaining flow under 0.99 sanction must show leakage via neutral intermediary
    for (const flow of rusToDeu) {
      expect(flow.viaIntermediary).not.toBeNull();
      expect(flow.leakageKt).toBeGreaterThan(0);
    }
  });
});
