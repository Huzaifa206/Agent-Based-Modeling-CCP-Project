/**
 * GEOSIM Web Audio Engine
 *
 * Layered ambient + event sound system using the Web Audio API only.
 * Procedural fallbacks (oscillators, noise, filters) allow the app to run
 * without any sample packs loaded.
 *
 * Camera/location-keyed crossfading:
 *   - Zoom level and terrain type drive ambient layer selection
 *   - 300-800 ms crossfade transitions between layers
 *
 * Event sounds:
 *   - missile_launch, impact, closure_alarm, sonar_ping, radio_chatter, diplomatic_tone
 *
 * Mix bus: ambient | events | narration with ducking and mute support.
 */

export type AmbientZone =
  | 'ocean'
  | 'coast'
  | 'port'
  | 'airport'
  | 'desert'
  | 'jungle'
  | 'mountains'
  | 'polar'
  | 'urban'
  | 'industrial';

export type EventSoundId =
  | 'missile_launch'
  | 'impact'
  | 'closure_alarm'
  | 'sonar_ping'
  | 'radio_chatter'
  | 'diplomatic_tone';

export interface AudioEngineConfig {
  ambientVolume: number; // 0..1
  eventsVolume: number;
  narrationVolume: number;
  muted: boolean;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private eventsBus: GainNode | null = null;
  private activeAmbientNodes: AudioNode[] = [];
  private currentZone: AmbientZone = 'ocean';
  private config: AudioEngineConfig;
  private initialized = false;

  constructor(config: Partial<AudioEngineConfig> = {}) {
    this.config = {
      ambientVolume: 0.45,
      eventsVolume: 0.7,
      narrationVolume: 0.9,
      muted: false,
      ...config,
    };
  }

  /** Must be called after a user gesture to satisfy browser autoplay policy */
  public init(): void {
    if (this.initialized) return;
    try {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.config.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      this.ambientBus = this.ctx.createGain();
      this.ambientBus.gain.value = this.config.ambientVolume;
      this.ambientBus.connect(this.masterGain);

      this.eventsBus = this.ctx.createGain();
      this.eventsBus.gain.value = this.config.eventsVolume;
      this.eventsBus.connect(this.masterGain);

      this.initialized = true;
      this.crossfadeToZone('ocean', 0);
    } catch (e) {
      console.warn('[AudioEngine] Web Audio API unavailable:', e);
    }
  }

  public setMuted(muted: boolean): void {
    this.config.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.1);
    }
  }

  public setAmbientVolume(v: number): void {
    this.config.ambientVolume = Math.max(0, Math.min(1, v));
    if (this.ambientBus && this.ctx) {
      this.ambientBus.gain.setTargetAtTime(this.config.ambientVolume, this.ctx.currentTime, 0.1);
    }
  }

  /**
   * Crossfade ambient layer to a new zone.
   * @param zone      - target zone type
   * @param fadeMs    - crossfade duration in ms (300-800 per spec)
   */
  public crossfadeToZone(zone: AmbientZone, fadeMs = 500): void {
    if (!this.ctx || !this.ambientBus) return;
    if (zone === this.currentZone && this.activeAmbientNodes.length > 0) return;
    this.currentZone = zone;

    // Fade out old nodes
    const oldNodes = [...this.activeAmbientNodes];
    this.activeAmbientNodes = [];
    const fadeSec = fadeMs / 1000;

    for (const node of oldNodes) {
      if (node instanceof GainNode) {
        node.gain.setTargetAtTime(0, this.ctx.currentTime, fadeSec * 0.4);
        setTimeout(() => { try { node.disconnect(); } catch (_) {} }, fadeMs + 200);
      }
    }

    // Build new procedural ambient for the zone
    const newLayer = this.buildProceduralAmbient(zone);
    if (!newLayer) return;

    const fadeIn = this.ctx.createGain();
    fadeIn.gain.value = 0;
    fadeIn.gain.setTargetAtTime(1, this.ctx.currentTime, fadeSec * 0.4);
    newLayer.connect(fadeIn);
    fadeIn.connect(this.ambientBus);
    this.activeAmbientNodes.push(fadeIn);
  }

  /**
   * Builds procedural ambient audio for a zone using oscillators and filtered noise.
   * Returns the root AudioNode (not yet connected to the ambient bus).
   */
  private buildProceduralAmbient(zone: AmbientZone): AudioNode | null {
    if (!this.ctx) return null;

    const merger = this.ctx.createChannelMerger(2);

    const makeNoise = (color: 'white' | 'pink', freq: number, q: number, vol: number): AudioNode => {
      const bufSize = this.ctx!.sampleRate * 2;
      const buf = this.ctx!.createBuffer(1, bufSize, this.ctx!.sampleRate);
      const data = buf.getChannelData(0);
      // White noise
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      // Pink noise approximation: low-pass the white noise
      if (color === 'pink') {
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < bufSize; i++) {
          const w = data[i]!;
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.96900 * b2 + w * 0.1538520;
          data[i] = (b0 + b1 + b2 + w * 0.5362) * 0.11;
        }
      }
      const src = this.ctx!.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.start();

      const filt = this.ctx!.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = freq;
      filt.Q.value = q;

      const gain = this.ctx!.createGain();
      gain.gain.value = vol;

      src.connect(filt);
      filt.connect(gain);
      return gain;
    };

    const makeTone = (freq: number, type: OscillatorType, vol: number, detune = 0): AudioNode => {
      const osc = this.ctx!.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const gain = this.ctx!.createGain();
      gain.gain.value = vol;
      osc.connect(gain);
      osc.start();
      return gain;
    };

    switch (zone) {
      case 'ocean': {
        const wave = makeNoise('pink', 220, 0.8, 0.28);
        const deep = makeTone(55, 'sine', 0.08);
        wave.connect(merger, 0, 0);
        deep.connect(merger, 0, 1);
        break;
      }
      case 'coast': {
        const surf = makeNoise('pink', 320, 0.9, 0.32);
        const wind = makeNoise('white', 1200, 2.0, 0.08);
        surf.connect(merger, 0, 0);
        wind.connect(merger, 0, 1);
        break;
      }
      case 'port': {
        const rumble = makeNoise('pink', 140, 0.6, 0.18);
        const machinery = makeTone(60, 'sawtooth', 0.04, -1200);
        const hiss = makeNoise('white', 3000, 1.5, 0.05);
        rumble.connect(merger, 0, 0);
        machinery.connect(merger, 0, 1);
        hiss.connect(merger, 0, 1);
        break;
      }
      case 'urban': {
        const traffic = makeNoise('pink', 300, 1.2, 0.2);
        const crowd = makeNoise('white', 1500, 3.0, 0.07);
        traffic.connect(merger, 0, 0);
        crowd.connect(merger, 0, 1);
        break;
      }
      case 'industrial': {
        const pump = makeTone(80, 'sawtooth', 0.06, -800);
        const rumble = makeNoise('pink', 100, 0.5, 0.22);
        const hiss = makeNoise('white', 4000, 2.0, 0.06);
        pump.connect(merger, 0, 0);
        rumble.connect(merger, 0, 0);
        hiss.connect(merger, 0, 1);
        break;
      }
      case 'desert': {
        const wind = makeNoise('white', 800, 3.0, 0.14);
        const low = makeNoise('pink', 80, 0.4, 0.09);
        wind.connect(merger, 0, 0);
        low.connect(merger, 0, 1);
        break;
      }
      case 'mountains': {
        const wind = makeNoise('white', 600, 1.5, 0.12);
        const silence = makeTone(0.01, 'sine', 0.001);
        wind.connect(merger, 0, 0);
        silence.connect(merger, 0, 1);
        break;
      }
      case 'polar': {
        const wind = makeNoise('white', 500, 1.0, 0.16);
        const creak = makeTone(120, 'sawtooth', 0.03, 300);
        wind.connect(merger, 0, 0);
        creak.connect(merger, 0, 1);
        break;
      }
      case 'jungle': {
        const insect = makeNoise('white', 3500, 5.0, 0.12);
        const rain = makeNoise('white', 1800, 1.0, 0.1);
        insect.connect(merger, 0, 0);
        rain.connect(merger, 0, 1);
        break;
      }
      case 'airport': {
        const jet = makeNoise('white', 2000, 1.2, 0.1);
        const crowd = makeNoise('pink', 800, 2.0, 0.09);
        jet.connect(merger, 0, 0);
        crowd.connect(merger, 0, 1);
        break;
      }
      default: {
        const silence = makeTone(0.01, 'sine', 0.001);
        silence.connect(merger, 0, 0);
      }
    }

    return merger;
  }

  /**
   * Plays a one-shot procedural event sound.
   */
  public playEvent(eventId: EventSoundId): void {
    if (!this.ctx || !this.eventsBus || !this.initialized || this.config.muted) return;
    const t = this.ctx.currentTime;

    switch (eventId) {
      case 'missile_launch': {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, t);
        osc.frequency.exponentialRampToValueAtTime(80, t + 0.6);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.3, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        osc.connect(g);
        g.connect(this.eventsBus);
        osc.start(t);
        osc.stop(t + 0.75);
        break;
      }
      case 'impact': {
        const bufSize = this.ctx.sampleRate * 0.5;
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.12));
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 180;
        const g = this.ctx.createGain();
        g.gain.value = 0.6;
        src.connect(lp);
        lp.connect(g);
        g.connect(this.eventsBus);
        src.start(t);
        break;
      }
      case 'closure_alarm': {
        for (let i = 0; i < 3; i++) {
          const osc = this.ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.value = 880 + i * 220;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0, t + i * 0.25);
          g.gain.linearRampToValueAtTime(0.18, t + i * 0.25 + 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.25 + 0.22);
          osc.connect(g);
          g.connect(this.eventsBus);
          osc.start(t + i * 0.25);
          osc.stop(t + i * 0.25 + 0.25);
        }
        break;
      }
      case 'sonar_ping': {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, t);
        osc.frequency.exponentialRampToValueAtTime(600, t + 0.8);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.25, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        osc.connect(g);
        g.connect(this.eventsBus);
        osc.start(t);
        osc.stop(t + 1.0);
        break;
      }
      case 'radio_chatter': {
        const bufSize = Math.round(this.ctx.sampleRate * 0.4);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1800;
        bp.Q.value = 0.5;
        const g = this.ctx.createGain();
        g.gain.value = 0.12;
        src.connect(bp);
        bp.connect(g);
        g.connect(this.eventsBus);
        src.start(t);
        break;
      }
      case 'diplomatic_tone': {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 440;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.1, t);
        g.gain.setTargetAtTime(0.001, t + 0.4, 0.15);
        osc.connect(g);
        g.connect(this.eventsBus);
        osc.start(t);
        osc.stop(t + 1.2);
        break;
      }
    }
  }

  public dispose(): void {
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.initialized = false;
  }
}

/** Singleton instance for the browser app */
export const audioEngine = new AudioEngine();
