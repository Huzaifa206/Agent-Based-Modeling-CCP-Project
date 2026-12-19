import { describe, expect, it } from 'vitest';
import { traceCausalChain, formatCausalPath } from '@sim/causal';
import { SimulationEngine } from '@sim/engine';
import { runHeadlessScenario } from '@sim/runner';
import hormuzScenario from '@scenarios/hormuz_closure.json';
import type { ScenarioConfig } from '@sim/types';

const scenario = hormuzScenario as ScenarioConfig;

describe('M2 Price, Insurance/Freight Contagion, Stockpile & Causal Log', () => {
  it('propagates Hormuz shock through freight, war-risk insurance, elastic prices, inflation, and causal log', () => {
    const engine = new SimulationEngine(scenario);
    const snap0 = engine.getSnapshot();
    const snap10 = engine.run(10);

    // 1. Freight & insurance rise
    expect(snap10.globalFreightIndex).toBeGreaterThan(snap0.globalFreightIndex);
    expect(snap10.avgWarRiskPremiumPct).toBeGreaterThan(snap0.avgWarRiskPremiumPct);

    // 2. Price events log elasticity and source
    const log = engine.getEventLog();
    const priceEvents = log.filter((e) => e.category === 'price');
    expect(priceEvents.length).toBeGreaterThan(0);
    for (const pe of priceEvents) {
      expect(pe.metrics['demandElasticity']).toBeDefined();
      expect(pe.metrics['elasticitySource']).toBeTruthy();
    }

    // 3. Importer inflation & stability respond to energy shock
    expect(snap10.countries['JPN']!.inflationRate).toBeGreaterThan(
      snap0.countries['JPN']!.inflationRate,
    );

    // 4. Causal chain traces back from a post-shock downstream event (stockpile/diplomacy) to Hormuz shock
    const downstream = log.find(
      (e) =>
        e.tick >= 2 &&
        (e.category === 'stockpile' || e.category === 'diplomacy') &&
        e.causedByIds.length > 0,
    );
    expect(downstream).toBeDefined();
    const chain = traceCausalChain(log, downstream!.id);
    expect(chain.length).toBeGreaterThanOrEqual(2);
    expect(chain.some((n) => n.event.category === 'shock')).toBe(true);
    expect(formatCausalPath(chain)).toContain('Hormuz');
  });

  it('validates Hormuz scenario via headless experiment runner', () => {
    const summary = runHeadlessScenario(scenario, 16);
    expect(summary.crudeIndexPeak).toBeGreaterThan(summary.crudeIndexStart);
    expect(summary.lngIndexPeak).toBeGreaterThan(summary.lngIndexStart);
    expect(summary.freightIndexPeak).toBeGreaterThan(100);
    expect(summary.bypassPeakUtilizationKt).toBeGreaterThan(1000);
    expect(summary.totalStockpileDrawdownEvents).toBeGreaterThan(0);
    expect(summary.totalDiplomaticEscalations).toBeGreaterThan(0);
  });
});
