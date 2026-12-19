import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { formatCausalPath, traceCausalChain } from './causal';
import { DEFAULT_SIM_CONFIG, type SimConfig } from './config';
import { SimulationEngine } from './engine';
import type { ScenarioConfig } from './types';

export interface RunSummary {
  scenarioId: string;
  seed: number | string;
  ticks: number;
  crudeIndexStart: number;
  crudeIndexPeak: number;
  crudeIndexEnd: number;
  lngIndexStart: number;
  lngIndexPeak: number;
  freightIndexPeak: number;
  totalStockpileDrawdownEvents: number;
  totalDiplomaticEscalations: number;
  bypassPeakUtilizationKt: number;
  sampleCausalChain: string;
}

export interface SweepPoint {
  seed: number | string;
  crudeDemandElasticity: number;
  tradeLogitBeta: number;
  crudeIndexPeak: number;
  lngIndexPeak: number;
  freightIndexPeak: number;
  bypassPeakUtilizationKt: number;
  diplomaticEscalations: number;
}

export function runHeadlessScenario(
  scenario: ScenarioConfig,
  ticks = 20,
  config: SimConfig = DEFAULT_SIM_CONFIG,
): RunSummary {
  const engine = new SimulationEngine(scenario, config);
  const initial = engine.getSnapshot();
  const crudeStart = initial.markets.crude.indexValue;
  const lngStart = initial.markets.lng.indexValue;

  let crudePeak = crudeStart;
  let lngPeak = lngStart;
  let freightPeak = initial.globalFreightIndex ?? 100;
  let bypassPeak = 0;
  let latestSnap = initial;

  for (let t = 0; t < ticks; t++) {
    latestSnap = engine.step();
    if (latestSnap.markets.crude.indexValue > crudePeak) {
      crudePeak = latestSnap.markets.crude.indexValue;
    }
    if (latestSnap.markets.lng.indexValue > lngPeak) {
      lngPeak = latestSnap.markets.lng.indexValue;
    }
    if ((latestSnap.globalFreightIndex ?? 100) > freightPeak) {
      freightPeak = latestSnap.globalFreightIndex ?? 100;
    }
    const bpSum = Object.values(latestSnap.bypasses).reduce(
      (acc, bp) => acc + bp.utilizedWeeklyKt,
      0,
    );
    if (bpSum > bypassPeak) bypassPeak = bpSum;
  }

  const log = engine.getEventLog();
  const drawdownEvents = log.filter((e) => e.category === 'stockpile');
  const diploEvents = log.filter((e) => e.category === 'diplomacy' || e.category === 'conflict');

  const sampleTarget =
    drawdownEvents[0] ?? diploEvents[0] ?? log[log.length - 1];
  const sampleChain = sampleTarget
    ? formatCausalPath(traceCausalChain(log, sampleTarget.id))
    : 'No events logged';

  return {
    scenarioId: scenario.id,
    seed: scenario.seed,
    ticks,
    crudeIndexStart: Math.round(crudeStart * 100) / 100,
    crudeIndexPeak: Math.round(crudePeak * 100) / 100,
    crudeIndexEnd: Math.round(latestSnap.markets.crude.indexValue * 100) / 100,
    lngIndexStart: Math.round(lngStart * 100) / 100,
    lngIndexPeak: Math.round(lngPeak * 100) / 100,
    freightIndexPeak: Math.round(freightPeak * 10) / 10,
    totalStockpileDrawdownEvents: drawdownEvents.length,
    totalDiplomaticEscalations: diploEvents.length,
    bypassPeakUtilizationKt: Math.round(bypassPeak),
    sampleCausalChain: sampleChain,
  };
}

/**
 * Runs a Monte Carlo / parameter sweep across seeds and key sensitivity parameters,
 * returning structured rows and a formatted CSV string.
 */
export function runParameterSweep(
  baseScenario: ScenarioConfig,
  options: {
    seeds?: Array<number | string>;
    crudeElasticities?: number[];
    logitBetas?: number[];
    ticks?: number;
  } = {},
): { rows: SweepPoint[]; csv: string } {
  const seeds = options.seeds ?? [101, 202, 303];
  const elasticities = options.crudeElasticities ?? [-0.05, -0.07, -0.11];
  const betas = options.logitBetas ?? [0.008, 0.012];
  const ticks = options.ticks ?? 16;

  const rows: SweepPoint[] = [];

  for (const seed of seeds) {
    for (const eps of elasticities) {
      for (const beta of betas) {
        const cfg: SimConfig = structuredClone(DEFAULT_SIM_CONFIG);
        cfg.commodities.crude.demandElasticity.value = eps;
        cfg.commodities.crude.logitBeta.value = beta;

        const scen: ScenarioConfig = { ...baseScenario, seed };
        const summary = runHeadlessScenario(scen, ticks, cfg);
        rows.push({
          seed,
          crudeDemandElasticity: eps,
          tradeLogitBeta: beta,
          crudeIndexPeak: summary.crudeIndexPeak,
          lngIndexPeak: summary.lngIndexPeak,
          freightIndexPeak: summary.freightIndexPeak,
          bypassPeakUtilizationKt: summary.bypassPeakUtilizationKt,
          diplomaticEscalations: summary.totalDiplomaticEscalations,
        });
      }
    }
  }

  const header = 'seed,crudeDemandElasticity,tradeLogitBeta,crudeIndexPeak,lngIndexPeak,freightIndexPeak,bypassPeakUtilizationKt,diplomaticEscalations';
  const lines = rows.map(
    (r) =>
      `${r.seed},${r.crudeDemandElasticity},${r.tradeLogitBeta},${r.crudeIndexPeak},${r.lngIndexPeak},${r.freightIndexPeak},${r.bypassPeakUtilizationKt},${r.diplomaticEscalations}`,
  );
  return { rows, csv: [header, ...lines].join('\n') };
}

// CLI entry point when invoked directly (supports node, tsx, and vite-node)
const runnerArgIdx = process.argv.findIndex(
  (a) => a.endsWith('runner.ts') || a.endsWith('runner.js'),
);
if (runnerArgIdx >= 0) {
  const args = process.argv.slice(runnerArgIdx + 1);
  const sweepMode = args.includes('--sweep');
  const outArgIdx = args.indexOf('--out');
  const outPathArg = outArgIdx >= 0 ? args[outArgIdx + 1] : undefined;
  const positional = args.filter(
    (a, idx) => !a.startsWith('--') && (outArgIdx < 0 || idx !== outArgIdx + 1),
  );
  const scenarioPath = resolve(positional[0] ?? 'scenarios/hormuz_closure.json');
  const ticks = Number(positional[1] ?? 20);
  const raw = JSON.parse(readFileSync(scenarioPath, 'utf-8')) as ScenarioConfig;

  if (sweepMode) {
    const { csv } = runParameterSweep(raw, { ticks });
    if (outPathArg) {
      const outPath = resolve(outPathArg);
      writeFileSync(outPath, csv, 'utf-8');
      console.log(`[sweep] Wrote CSV to ${outPath}`);
    } else {
      console.log(csv);
    }
  } else {
    const summary = runHeadlessScenario(raw, ticks);
    console.log(JSON.stringify(summary, null, 2));
  }
}
