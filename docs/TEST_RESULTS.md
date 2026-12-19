# Test Results — GeoSim-ABM

Verified on 2026-12-19 with:
```bash
npm run typecheck
npm test
npm run build
```

## Summary
- **TypeScript (`tsc --noEmit`)**: PASS (0 errors, strict mode with `noUncheckedIndexedAccess`).
- **Vitest (`vitest run`)**: **7/7 test files passed, 18/18 tests passed** (duration `10.35s`).
- **Production Build (`vite build`)**: PASS (`97 modules transformed`, built in `9.42s`).
  - `dist/index.html` (`0.83 kB`)
  - `dist/assets/sim.worker-C6UbF0W3.js` (`153.65 kB`)
  - `dist/assets/index-DT7GqKah.css` (`1.43 kB`)
  - `dist/assets/index-CH9bDRHZ.js` (`1,073.90 kB`)

## Test File Breakdown
| Test File | Tests | Time | Result |
|---|---:|---:|---|
| `tests/rng.test.ts` | 3 | 57 ms | PASS |
| `tests/atlas.test.ts` | 3 | 107 ms | PASS |
| `tests/trade.test.ts` | 3 | 812 ms | PASS |
| `tests/m2_contagion.test.ts` | 2 | 1,219 ms | PASS |
| `tests/sweep.test.ts` | 1 | 1,548 ms | PASS |
| `tests/invariants.test.ts` | 4 | 5,313 ms | PASS |
| `tests/determinism.test.ts` | 2 | 6,274 ms | PASS |

## Key Verified Invariants
- 500-tick deterministic reproducibility (identical `SimSnapshot` and event log for same seed).
- Non-negative resource inventories and unmet demand across all 6 commodities (`crude`, `lng`, `grain`, `natural_gas`, `fertilizer`, `semiconductors`).
- Trust bounded in `[0, 1]`, relation scores in `[-100, 100]`, stability in `[0, 100]`, prices in `[0.3×ref, 4.5×ref]`.
- Dijkstra maritime routing avoids closed Suez/Bab el-Mandeb chokepoints and reroutes via Cape of Good Hope.
- Manual interventions (`intervene()`), environmental shocks, diplomatic messages, and live agent snapshots (`vessels`, `navalTaskForces`, `aircraft`, `ports`).
- All 6 research scenarios (`S1`–`S6`) execute cleanly with 26 unique sovereign nations.
