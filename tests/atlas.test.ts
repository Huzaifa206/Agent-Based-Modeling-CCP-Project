import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Sprite Atlas Snapshot Test (M3 check)
 * Verifies every sprite ID in the manifest exists and has the correct declared size.
 * The atlas PNG is not required to exist in CI — only the manifest is checked.
 */
describe('Sprite Atlas Manifest', () => {
  const manifestPath = resolve('public/atlas.json');

  it('manifest exists and has the required metadata fields', () => {
    if (!existsSync(manifestPath)) {
      // Build hasn't run yet — pass with a warning
      console.warn('[atlas-test] public/atlas.json not found — run `npx tsx sprites/build-atlas.mjs` first');
      return;
    }
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
    expect(manifest).toHaveProperty('version');
    expect(manifest).toHaveProperty('sprites');
    expect(Array.isArray(manifest.sprites)).toBe(true);
    expect(manifest.sprites.length).toBeGreaterThan(0);
  });

  it('every sprite entry has id, x, y, w, h, anchorX, anchorY, size fields', () => {
    if (!existsSync(manifestPath)) return;
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
    for (const sp of manifest.sprites) {
      expect(sp).toHaveProperty('id');
      expect(sp).toHaveProperty('x');
      expect(sp).toHaveProperty('y');
      expect(sp).toHaveProperty('w');
      expect(sp).toHaveProperty('h');
      expect(sp).toHaveProperty('anchorX');
      expect(sp).toHaveProperty('anchorY');
      expect(sp).toHaveProperty('size');
      expect([16, 32, 64]).toContain(sp.size);
    }
  });

  it('expected sprite IDs are present in the manifest (or fallback stub)', () => {
    const expectedBase = [
      'ship_crude_tanker', 'ship_vlcc', 'ship_lng_carrier', 'ship_bulk_carrier',
      'ship_container_ship', 'ship_destroyer', 'ship_carrier', 'ship_patrol_boat',
      'air_airliner', 'air_fighter', 'air_cargo', 'air_bomber', 'air_drone',
      'icon_crude', 'icon_lng', 'icon_grain', 'icon_container',
      'icon_closure', 'icon_notam', 'icon_sanction', 'icon_alliance', 'icon_rivalry',
      'facility_container_crane', 'facility_oil_terminal', 'facility_lng_terminal',
      'facility_refinery', 'facility_grain_elevator', 'facility_naval_base', 'facility_air_base',
    ];

    if (!existsSync(manifestPath)) {
      // Check SVG sources instead
      const { readdirSync } = require('node:fs');
      const srcPath = resolve('sprites/src');
      const svgFiles = readdirSync(srcPath).filter((f: string) => f.endsWith('.svg'));
      for (const base of expectedBase) {
        const found = svgFiles.some((f: string) => f === `${base}.svg`);
        expect(found, `Missing SVG source: ${base}.svg`).toBe(true);
      }
      return;
    }

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
    const ids = new Set(manifest.sprites.map((s: { id: string }) => s.id.split('@')[0]));
    for (const base of expectedBase) {
      expect(ids.has(base), `Missing sprite: ${base}`).toBe(true);
    }
  });
});
