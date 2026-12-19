import { describe, expect, it } from 'vitest';
import { SeededRNG } from '@sim/rng';

describe('SeededRNG (xoshiro128**)', () => {
  it('produces identical sequences for identical numeric or string seeds', () => {
    const r1 = new SeededRNG(123456);
    const r2 = new SeededRNG(123456);
    for (let i = 0; i < 200; i++) {
      expect(r1.nextUint32()).toBe(r2.nextUint32());
      expect(r1.nextFloat()).toBe(r2.nextFloat());
    }

    const s1 = new SeededRNG('hormuz-2026');
    const s2 = new SeededRNG('hormuz-2026');
    for (let i = 0; i < 100; i++) {
      expect(s1.nextFloat()).toBe(s2.nextFloat());
    }
  });

  it('produces distinct sequences for different seeds', () => {
    const r1 = new SeededRNG(1);
    const r2 = new SeededRNG(2);
    const seq1 = Array.from({ length: 10 }, () => r1.nextUint32());
    const seq2 = Array.from({ length: 10 }, () => r2.nextUint32());
    expect(seq1).not.toEqual(seq2);
  });

  it('samples softmax choices deterministically and favors higher utility', () => {
    const rng = new SeededRNG(99);
    const counts = [0, 0, 0];
    for (let i = 0; i < 1000; i++) {
      const idx = rng.sampleSoftmax([0.1, 2.5, 0.2], 0.5);
      counts[idx]! += 1;
    }
    expect(counts[1]).toBeGreaterThan(900);
  });
});
