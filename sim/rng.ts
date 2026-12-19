/**
 * Deterministic xoshiro128** PRNG seeded via SplitMix32.
 * Pure TypeScript, zero DOM/platform dependencies, identical across Node and browser.
 */

export interface RngState {
  s0: number;
  s1: number;
  s2: number;
  s3: number;
}

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

function splitmix32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x9e3779b9) >>> 0;
    let t = a ^ (a >>> 16);
    t = Math.imul(t, 0x21f0aaad) >>> 0;
    t = t ^ (t >>> 15);
    t = Math.imul(t, 0x735a2d97) >>> 0;
    t = t ^ (t >>> 15);
    return t >>> 0;
  };
}

export function hashSeed(seed: number | string): number {
  if (typeof seed === 'number') {
    return seed >>> 0;
  }
  // FNV-1a 32-bit hash
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export class SeededRNG {
  private s0: number;
  private s1: number;
  private s2: number;
  private s3: number;

  constructor(seed: number | string) {
    const sm = splitmix32(hashSeed(seed));
    this.s0 = sm();
    this.s1 = sm();
    this.s2 = sm();
    this.s3 = sm();
    if ((this.s0 | this.s1 | this.s2 | this.s3) === 0) {
      this.s0 = 1;
    }
  }

  public getState(): RngState {
    return { s0: this.s0, s1: this.s1, s2: this.s2, s3: this.s3 };
  }

  public setState(state: RngState): void {
    this.s0 = state.s0 >>> 0;
    this.s1 = state.s1 >>> 0;
    this.s2 = state.s2 >>> 0;
    this.s3 = state.s3 >>> 0;
  }

  /** Returns uint32 in [0, 2^32 - 1] */
  public nextUint32(): number {
    const result = Math.imul(rotl(Math.imul(this.s1, 5) >>> 0, 7), 9) >>> 0;
    const t = (this.s1 << 9) >>> 0;

    this.s2 ^= this.s0;
    this.s3 ^= this.s1;
    this.s1 ^= this.s2;
    this.s0 ^= this.s3;

    this.s2 ^= t;
    this.s3 = rotl(this.s3, 11);

    return result;
  }

  /** Returns float in [0, 1) */
  public nextFloat(): number {
    return this.nextUint32() / 4294967296;
  }

  /** Returns integer in [min, max] inclusive */
  public nextInt(min: number, max: number): number {
    if (max <= min) return min;
    const span = max - min + 1;
    return min + Math.floor(this.nextFloat() * span);
  }

  /** Box-Muller standard normal N(0, 1) */
  public nextGaussian(): number {
    let u = 0;
    let v = 0;
    while (u === 0) u = this.nextFloat();
    while (v === 0) v = this.nextFloat();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  /** Softmax choice over utility values with temperature > 0 */
  public sampleSoftmax(utilities: readonly number[], temperature: number): number {
    if (utilities.length === 0) return -1;
    const temp = Math.max(temperature, 1e-6);
    let maxU = -Infinity;
    for (let i = 0; i < utilities.length; i++) {
      const u = utilities[i]!;
      if (u > maxU) maxU = u;
    }
    const weights: number[] = new Array(utilities.length);
    let sum = 0;
    for (let i = 0; i < utilities.length; i++) {
      const w = Math.exp((utilities[i]! - maxU) / temp);
      weights[i] = w;
      sum += w;
    }
    if (sum <= 0 || !Number.isFinite(sum)) {
      return 0;
    }
    let r = this.nextFloat() * sum;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i]!;
      if (r <= 0) return i;
    }
    return weights.length - 1;
  }
}
