import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runParameterSweep } from '@sim/runner';
import type { ScenarioConfig } from '@sim/types';

describe('Headless Parameter Sweep Runner', () => {
  it('executes multi-seed elasticity sweep and emits valid CSV', () => {
    const scenario = JSON.parse(
      readFileSync(resolve('scenarios/hormuz_closure.json'), 'utf-8'),
    ) as ScenarioConfig;

    const { rows, csv } = runParameterSweep(scenario, {
      seeds: [1, 2],
      crudeElasticities: [-0.05, -0.10],
      logitBetas: [0.012],
      ticks: 6,
    });

    expect(rows.length).toBe(4);
    expect(csv.split('\n').length).toBe(5);
    // Stricter demand elasticity (-0.05) produces equal or higher crude peak than -0.10
    const strictRow = rows.find((r) => r.seed === 1 && r.crudeDemandElasticity === -0.05)!;
    const looseRow = rows.find((r) => r.seed === 1 && r.crudeDemandElasticity === -0.10)!;
    expect(strictRow.crudeIndexPeak).toBeGreaterThanOrEqual(looseRow.crudeIndexPeak);
  });
});
