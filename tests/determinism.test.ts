import { describe, expect, it } from 'vitest';
import { SimulationEngine } from '@sim/engine';
import hormuzScenario from '@scenarios/hormuz_closure.json';
import type { ScenarioConfig } from '@sim/types';

const scenario = hormuzScenario as ScenarioConfig;

describe('Determinism over 500 ticks', () => {
  it('produces identical snapshots and event logs over 500 ticks with the same seed and config', () => {
    const engineA = new SimulationEngine(scenario);
    const engineB = new SimulationEngine(scenario);

    const snapA = engineA.run(500);
    const snapB = engineB.run(500);

    expect(snapA.tick).toBe(500);
    expect(snapA).toEqual(snapB);
    expect(engineA.getEventLog()).toEqual(engineB.getEventLog());
  }, 15000);

  it('produces different trajectories when seed changes', () => {
    const engineA = new SimulationEngine({ ...scenario, seed: 101 });
    const engineB = new SimulationEngine({ ...scenario, seed: 202 });

    const snapA = engineA.run(25);
    const snapB = engineB.run(25);

    expect(snapA.relations).not.toEqual(snapB.relations);
  });
});
