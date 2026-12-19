import { describe, expect, it } from 'vitest';
import { SimulationEngine } from '@sim/engine';
import { findOptimalMaritimePath } from '@trade/maritimeGraph';
import type { ScenarioConfig } from '@sim/types';
import s1 from '@scenarios/s1_baseline.json';
import s2 from '@scenarios/s2_demand_surge.json';
import s3 from '@scenarios/s3_climate_crisis.json';
import s4 from '@scenarios/s4_multi_chokepoint.json';
import s5 from '@scenarios/s5_adaptive_resilience.json';
import s6 from '@scenarios/s6_friendshoring.json';

describe('GeoSim-ABM Scientific Invariants & Upgraded Subsystems', () => {
  it('maintains non-negative inventories, bounded trust, and bounded prices across 6 commodities', () => {
    const engine = new SimulationEngine(s4 as ScenarioConfig);
    const snap = engine.run(25);

    for (const c of Object.values(snap.countries)) {
      for (const id of ['crude', 'lng', 'grain', 'natural_gas', 'fertilizer', 'semiconductors'] as const) {
        expect(c.stockpiles[id]).toBeGreaterThanOrEqual(0);
        expect(c.unmetDemandWeekly[id]).toBeGreaterThanOrEqual(0);
      }
      expect(c.stability).toBeGreaterThanOrEqual(0);
      expect(c.stability).toBeLessThanOrEqual(100);
    }

    for (const rel of snap.relations) {
      expect(rel.trust).toBeGreaterThanOrEqual(0);
      expect(rel.trust).toBeLessThanOrEqual(1);
      expect(rel.score).toBeGreaterThanOrEqual(-100);
      expect(rel.score).toBeLessThanOrEqual(100);
      expect(rel.geopoliticalState).toBeDefined();
    }

    for (const m of Object.values(snap.markets)) {
      expect(m.currentPriceUsdPerTon).toBeGreaterThanOrEqual(m.referencePriceUsdPerTon * 0.29);
      expect(m.currentPriceUsdPerTon).toBeLessThanOrEqual(m.referencePriceUsdPerTon * 4.51);
    }
  });

  it('reroutes maritime graph via Cape of Good Hope when Suez and Bab el-Mandeb are closed', () => {
    const engine = new SimulationEngine(s1 as ScenarioConfig);
    const snap = engine.getSnapshot();

    const openPath = findOptimalMaritimePath('arabian_sea', 'west_med', snap.chokepoints);
    expect(openPath.reachable).toBe(true);
    expect(openPath.chokepoints).toContain('suez_canal');

    const closedCps = structuredClone(snap.chokepoints);
    closedCps.suez_canal!.status = 'closed';
    closedCps.suez_canal!.capacityFraction = 0;
    closedCps.bab_el_mandeb!.status = 'closed';
    closedCps.bab_el_mandeb!.capacityFraction = 0;

    const rerouted = findOptimalMaritimePath('arabian_sea', 'west_med', closedCps);
    expect(rerouted.reachable).toBe(true);
    expect(rerouted.chokepoints).not.toContain('suez_canal');
    expect(rerouted.chokepoints).not.toContain('bab_el_mandeb');
    expect(rerouted.chokepoints).toContain('cape_of_good_hope');
    expect(rerouted.totalDistanceKm).toBeGreaterThan(openPath.totalDistanceKm);
  });

  it('records manual interventions, environmental shocks, diplomatic messages, and live agents', () => {
    const engine = new SimulationEngine(s1 as ScenarioConfig);
    engine.intervene({
      type: 'environmental_shock',
      targetId: 'UKR',
      value: 'drought',
      description: 'Test drought intervention',
    });
    const snap = engine.run(5);

    expect(snap.interventions?.length).toBe(1);
    expect(snap.environmentalEvents?.length).toBeGreaterThanOrEqual(1);
    expect(engine.getEventLog().some((e) => e.category === 'environment' && e.isIntervention)).toBe(true);
    expect(snap.agents?.vessels.length).toBeGreaterThan(0);
    expect(snap.agents?.ports.length).toBeGreaterThan(0);
    expect(snap.messages?.length).toBeGreaterThanOrEqual(0);
  });

  it('executes all 6 research scenarios (S1-S6) with 26 nations cleanly', () => {
    const scenarios = [s1, s2, s3, s4, s5, s6] as ScenarioConfig[];
    for (const sc of scenarios) {
      const engine = new SimulationEngine(sc);
      const snap = engine.run(6);
      expect(Object.keys(snap.countries).length).toBe(26);
      expect(snap.tick).toBe(6);
      expect(snap.flows.length).toBeGreaterThan(0);
    }
  });
});
