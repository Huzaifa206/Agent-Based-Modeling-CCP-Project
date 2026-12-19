import { create } from 'zustand';
import type { ManualIntervention, ScenarioConfig, SimSnapshot } from '@sim/types';
import hormuzScenario from '@scenarios/hormuz_closure.json';
import { audioEngine } from '@audio/engine';
import type { WorkerInMessage, WorkerOutMessage } from './sim.worker';

export type SimSpeed = 0 | 1 | 4 | 16;

export interface HistoryPoint {
  tick: number;
  date: string;
  crudeIndex: number;
  lngIndex: number;
  grainIndex: number;
  gasIndex: number;
  fertilizerIndex: number;
  semiIndex: number;
  freightIndex: number;
  warRiskPct: number;
  globalTradeStress: number;
}

interface SimStore {
  snapshot: SimSnapshot | null;
  history: HistoryPoint[];
  speed: SimSpeed;
  worker: Worker | null;
  ready: boolean;
  error: string | null;
  selectedCountry: string | null;
  selectedChokepoint: string | null;
  selectedEventId: string | null;
  focusTarget: { lon: number; lat: number; cameraZ?: number; nonce: number } | null;
  activeScenarioId: string;
  muted: boolean;
  ambientVolume: number;

  // Actions
  initWorker: () => void;
  setSpeed: (speed: SimSpeed) => void;
  loadScenario: (scenario: ScenarioConfig) => void;
  selectCountry: (iso3: string | null) => void;
  selectChokepoint: (id: string | null) => void;
  selectEvent: (id: string | null) => void;
  focusCamera: (lon: number, lat: number, cameraZ?: number) => void;
  step: () => void;
  intervene: (intervention: Omit<ManualIntervention, 'id' | 'tick'>) => void;
  toggleMute: () => void;
  setAmbientVolume: (v: number) => void;
}

function sendToWorker(worker: Worker | null, msg: WorkerInMessage) {
  worker?.postMessage(msg);
}

function toHistoryPoint(snap: SimSnapshot): HistoryPoint {
  return {
    tick: snap.tick,
    date: snap.date,
    crudeIndex: snap.markets.crude.indexValue,
    lngIndex: snap.markets.lng.indexValue,
    grainIndex: snap.markets.grain.indexValue,
    gasIndex: snap.markets.natural_gas?.indexValue ?? 0,
    fertilizerIndex: snap.markets.fertilizer?.indexValue ?? 0,
    semiIndex: snap.markets.semiconductors?.indexValue ?? 0,
    freightIndex: snap.globalFreightIndex,
    warRiskPct: snap.avgWarRiskPremiumPct,
    globalTradeStress: snap.globalTradeStress,
  };
}

export const useSimStore = create<SimStore>((set, get) => ({
  snapshot: null,
  history: [],
  speed: 0,
  worker: null,
  ready: false,
  error: null,
  selectedCountry: null,
  selectedChokepoint: null,
  selectedEventId: null,
  focusTarget: null,
  activeScenarioId: 'hormuz_closure',
  muted: false,
  ambientVolume: 0.45,

  initWorker: () => {
    const existing = get().worker;
    if (existing) {
      existing.terminate();
    }

    const worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });

    worker.addEventListener('message', (ev: MessageEvent<WorkerOutMessage>) => {
      const msg = ev.data;
      if (msg.type === 'SNAPSHOT') {
        const snap = msg.snapshot;
        set((state) => {
          const prev = state.history;
          const alreadyHasTick = prev.length > 0 && prev[prev.length - 1]!.tick === snap.tick;
          const nextHistory =
            snap.tick === 0
              ? [toHistoryPoint(snap)]
              : alreadyHasTick
                ? prev
                : [...prev.slice(-103), toHistoryPoint(snap)];
          return { snapshot: snap, history: nextHistory };
        });
      } else if (msg.type === 'READY') {
        set({ ready: true });
      } else if (msg.type === 'ERROR') {
        set({ error: msg.message });
        console.error('[SimWorker]', msg.message);
      }
    });

    worker.addEventListener('error', (e) => {
      set({ error: `Worker error: ${e.message}` });
    });

    set({ worker, ready: false, error: null, history: [] });
    sendToWorker(worker, { type: 'INIT', scenario: hormuzScenario as ScenarioConfig });
  },

  setSpeed: (speed) => {
    const { worker } = get();
    set({ speed });
    if (speed === 0) {
      sendToWorker(worker, { type: 'PAUSE' });
    } else {
      sendToWorker(worker, { type: 'SET_SPEED', ticksPerSecond: speed });
      sendToWorker(worker, { type: 'RESUME' });
    }
  },

  loadScenario: (scenario) => {
    const { worker } = get();
    set({
      ready: false,
      snapshot: null,
      history: [],
      speed: 0,
      selectedCountry: null,
      selectedChokepoint: null,
      selectedEventId: null,
      activeScenarioId: scenario.id,
    });
    sendToWorker(worker, { type: 'RESET', scenario });
  },

  selectCountry: (iso3) => set({ selectedCountry: iso3, selectedChokepoint: null }),
  selectChokepoint: (id) => set({ selectedChokepoint: id, selectedCountry: null }),
  selectEvent: (id) => set({ selectedEventId: id }),

  focusCamera: (lon, lat, cameraZ) =>
    set({ focusTarget: { lon, lat, cameraZ, nonce: Date.now() } }),

  step: () => {
    const { worker } = get();
    sendToWorker(worker, { type: 'STEP' });
  },

  intervene: (intervention) => {
    const { worker } = get();
    sendToWorker(worker, { type: 'INTERVENE', intervention });
  },

  toggleMute: () => {
    const nextMuted = !get().muted;
    audioEngine.setMuted(nextMuted);
    set({ muted: nextMuted });
  },

  setAmbientVolume: (v) => {
    const clamped = Math.max(0, Math.min(1, v));
    audioEngine.setAmbientVolume(clamped);
    if (clamped > 0 && get().muted) {
      audioEngine.setMuted(false);
      set({ muted: false, ambientVolume: clamped });
    } else {
      set({ ambientVolume: clamped });
    }
  },
}));
