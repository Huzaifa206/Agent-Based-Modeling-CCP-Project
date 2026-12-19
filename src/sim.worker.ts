/**
 * Sim Web Worker
 * Runs the SimulationEngine on a dedicated thread.
 * Publishes immutable SimSnapshot to the UI at a fixed rate.
 */

import { SimulationEngine } from '@sim/engine';
import { DEFAULT_SIM_CONFIG } from '@sim/config';
import type { ManualIntervention, ScenarioConfig, SimSnapshot } from '@sim/types';

export type WorkerInMessage =
  | { type: 'INIT'; scenario: ScenarioConfig }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'SET_SPEED'; ticksPerSecond: number }
  | { type: 'STEP' }
  | { type: 'RESET'; scenario: ScenarioConfig }
  | { type: 'INTERVENE'; intervention: Omit<ManualIntervention, 'id' | 'tick'> };

export type WorkerOutMessage =
  | { type: 'SNAPSHOT'; snapshot: SimSnapshot }
  | { type: 'ERROR'; message: string }
  | { type: 'READY' };

let engine: SimulationEngine | null = null;
let paused = true;
let ticksPerSecond = 1;
let intervalId: ReturnType<typeof setInterval> | null = null;

function broadcast(msg: WorkerOutMessage) {
  self.postMessage(msg);
}

function startLoop() {
  if (intervalId !== null) clearInterval(intervalId);
  intervalId = setInterval(() => {
    if (!engine || paused) return;
    try {
      const snap = engine.step();
      broadcast({ type: 'SNAPSHOT', snapshot: snap });
    } catch (e) {
      broadcast({ type: 'ERROR', message: String(e) });
    }
  }, Math.round(1000 / Math.max(0.25, ticksPerSecond)));
}

self.addEventListener('message', (ev: MessageEvent<WorkerInMessage>) => {
  const msg = ev.data;
  try {
    switch (msg.type) {
      case 'INIT':
      case 'RESET':
        engine = new SimulationEngine(msg.scenario, DEFAULT_SIM_CONFIG);
        paused = true;
        broadcast({ type: 'SNAPSHOT', snapshot: engine.getSnapshot() });
        broadcast({ type: 'READY' });
        break;
      case 'PAUSE':
        paused = true;
        break;
      case 'RESUME':
        paused = false;
        startLoop();
        break;
      case 'SET_SPEED':
        ticksPerSecond = msg.ticksPerSecond;
        if (!paused) startLoop();
        break;
      case 'STEP':
        if (engine) {
          const snap = engine.step();
          broadcast({ type: 'SNAPSHOT', snapshot: snap });
        }
        break;
      case 'INTERVENE':
        if (engine) {
          engine.intervene(msg.intervention);
          broadcast({ type: 'SNAPSHOT', snapshot: engine.getSnapshot() });
        }
        break;
    }
  } catch (e) {
    broadcast({ type: 'ERROR', message: String(e) });
  }
});
