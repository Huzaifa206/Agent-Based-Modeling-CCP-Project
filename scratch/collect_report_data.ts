import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SimulationEngine } from '../sim/engine';
import { runParameterSweep } from '../sim/runner';
import type { ScenarioConfig } from '../sim/types';

const SCENARIO_FILES = [
  'scenarios/s1_baseline.json',
  'scenarios/s2_demand_surge.json',
  'scenarios/s3_climate_crisis.json',
  'scenarios/s4_multi_chokepoint.json',
  'scenarios/s5_adaptive_resilience.json',
  'scenarios/s6_friendshoring.json',
];

const TICKS = 24;
const results: Record<string, any> = {};

for (const file of SCENARIO_FILES) {
  const raw = JSON.parse(readFileSync(resolve(file), 'utf-8')) as ScenarioConfig;
  const engine = new SimulationEngine(raw);
  const series: any[] = [];
  let snap = engine.getSnapshot();
  const pushPoint = (s: typeof snap) => {
    const vals = Object.values(s.countries);
    const minStab = Math.min(...vals.map((c) => c.stability));
    const avgStab = vals.reduce((a, c) => a + c.stability, 0) / vals.length;
    const avgInd = vals.reduce((a, c) => a + (c.industrialCapacity ?? 1), 0) / vals.length;
    const bypassKt = Object.values(s.bypasses).reduce((a, b) => a + b.utilizedWeeklyKt, 0);
    series.push({
      tick: s.tick,
      date: s.date,
      crude: Number(s.markets.crude.indexValue.toFixed(2)),
      lng: Number(s.markets.lng.indexValue.toFixed(2)),
      grain: Number(s.markets.grain.indexValue.toFixed(2)),
      natural_gas: Number(s.markets.natural_gas.indexValue.toFixed(2)),
      fertilizer: Number(s.markets.fertilizer.indexValue.toFixed(2)),
      semiconductors: Number(s.markets.semiconductors.indexValue.toFixed(2)),
      freight: Number(s.globalFreightIndex.toFixed(1)),
      warRiskPct: Number(s.avgWarRiskPremiumPct.toFixed(2)),
      globalTradeStress: Number(s.globalTradeStress.toFixed(1)),
      minStability: Number(minStab.toFixed(2)),
      avgStability: Number(avgStab.toFixed(2)),
      avgIndCap: Number((avgInd * 100).toFixed(2)),
      bypassKt: Math.round(bypassKt),
      vessels: s.agents?.vessels.length ?? 0,
      navalTF: s.agents?.navalTaskForces.length ?? 0,
      aircraft: s.agents?.aircraft.length ?? 0,
      messages: s.messages?.length ?? 0,
    });
  };
  pushPoint(snap);
  for (let t = 0; t < TICKS; t++) {
    snap = engine.step();
    pushPoint(snap);
  }
  const log = engine.getEventLog();
  results[raw.id] = {
    id: raw.id,
    name: raw.name,
    seed: raw.seed,
    ticks: TICKS,
    countries: Object.keys(snap.countries).length,
    drawdownEvents: log.filter((e) => e.category === 'stockpile').length,
    diploEvents: log.filter((e) => e.category === 'diplomacy' || e.category === 'conflict').length,
    envEvents: log.filter((e) => e.category === 'environment').length,
    totalEvents: log.length,
    series,
  };
}

const s4 = JSON.parse(readFileSync(resolve('scenarios/s4_multi_chokepoint.json'), 'utf-8')) as ScenarioConfig;
const sweep = runParameterSweep(s4, {
  seeds: [101, 202, 303],
  crudeElasticities: [-0.05, -0.07, -0.11],
  logitBetas: [0.008, 0.012],
  ticks: 16,
});

const out = { scenarios: results, sweep: sweep.rows };
writeFileSync(resolve('docs/report_data.json'), JSON.stringify(out, null, 2));
console.log('Saved docs/report_data.json');
