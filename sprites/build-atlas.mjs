/**
 * GEOSIM Sprite Atlas Build Script
 * Renders SVG sources from sprites/src/ into a single PNG atlas with JSON manifest.
 * Uses @resvg/resvg-js for SVG rasterization, sharp for atlas packing.
 *
 * Usage: node --loader ts-node/esm sprites/build-atlas.mjs
 *   OR:  npx tsx sprites/build-atlas.mjs
 *
 * Output:
 *   public/atlas.png       — single texture atlas
 *   public/atlas.json      — manifest with id, frame, size, anchor
 *   sprites/preview.html   — visual contact sheet for review
 */

import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, basename, resolve } from 'node:path';

const SRC_DIR = resolve('sprites/src');
const OUT_PNG = resolve('public/atlas.png');
const OUT_JSON = resolve('public/atlas.json');
const OUT_HTML = resolve('sprites/preview.html');

const SIZES = [64, 32, 16]; // LOD levels
const PADDING = 2;
const COLS = 8;

async function main() {
  // Lazy-load resvg and sharp to handle environments where only one is available
  let Resvg, sharp;
  try {
    const resvgMod = await import('@resvg/resvg-js');
    Resvg = resvgMod.Resvg;
  } catch {
    console.warn('Warning: @resvg/resvg-js not available — writing placeholder atlas.');
  }
  try {
    const sharpMod = await import('sharp');
    sharp = sharpMod.default;
  } catch {
    console.warn('Warning: sharp not available — writing placeholder atlas.');
  }

  mkdirSync(resolve('public'), { recursive: true });
  const svgFiles = readdirSync(SRC_DIR)
    .filter((f) => f.endsWith('.svg'))
    .sort();

  if (!Resvg || !sharp) {
    // Emit a stub manifest so the app can still start
    const manifest = {
      version: '0.1.0',
      atlasWidth: 1,
      atlasHeight: 1,
      sprites: svgFiles.flatMap((file) =>
        SIZES.map((size) => ({
          id: `${basename(file, '.svg')}@${size}`,
          x: 0,
          y: 0,
          w: size,
          h: size,
          anchorX: 0.5,
          anchorY: 0.5,
          size,
        })),
      ),
    };
    writeFileSync(OUT_JSON, JSON.stringify(manifest, null, 2));
    console.log(`[atlas] Stub manifest written (${manifest.sprites.length} entries) → ${OUT_JSON}`);
    return;
  }

  const entries = [];

  for (const file of svgFiles) {
    const svgText = readFileSync(join(SRC_DIR, file), 'utf-8');
    const name = basename(file, '.svg');
    for (const size of SIZES) {
      const resvg = new Resvg(svgText, {
        fitTo: { mode: 'width', value: size },
        font: { loadSystemFonts: false },
      });
      const pngData = resvg.render();
      const png = pngData.asPng();
      entries.push({ name, size, png, w: size, h: size });
    }
  }

  // Pack into rows of COLS
  const totalEntries = entries.length;
  const rows = Math.ceil(totalEntries / COLS);
  const maxSize = SIZES[0];
  const atlasW = COLS * (maxSize + PADDING) + PADDING;
  const atlasH = rows * (maxSize + PADDING) + PADDING;

  // Compose with sharp
  const compositeOps = [];
  const manifest = { version: '0.1.0', atlasWidth: atlasW, atlasHeight: atlasH, sprites: [] };

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const x = PADDING + col * (maxSize + PADDING) + Math.floor((maxSize - entry.w) / 2);
    const y = PADDING + row * (maxSize + PADDING) + Math.floor((maxSize - entry.h) / 2);

    compositeOps.push({ input: Buffer.from(entry.png), top: y, left: x });
    manifest.sprites.push({
      id: `${entry.name}@${entry.size}`,
      x,
      y,
      w: entry.w,
      h: entry.h,
      anchorX: 0.5,
      anchorY: 0.5,
      size: entry.size,
    });
  }

  // Create blank canvas and composite
  await sharp({
    create: { width: atlasW, height: atlasH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite(compositeOps)
    .png()
    .toFile(OUT_PNG);

  writeFileSync(OUT_JSON, JSON.stringify(manifest, null, 2));

  // Generate preview HTML
  const htmlRows = [];
  for (const sp of manifest.sprites) {
    htmlRows.push(
      `<div style="display:inline-block;margin:4px;text-align:center;vertical-align:top;">` +
        `<canvas id="${sp.id}" width="${sp.w}" height="${sp.h}" style="background:#14181d;display:block;"></canvas>` +
        `<div style="font-size:9px;color:#e8e2d0;font-family:monospace;margin-top:2px;">${sp.id}</div></div>`,
    );
  }

  const html = `<!DOCTYPE html><html><head><title>GEOSIM Sprite Preview</title>
<style>body{background:#14181d;color:#e8e2d0;font-family:monospace;padding:16px;}</style>
</head><body>
<h2 style="color:#d9a441;">GEOSIM Sprite Atlas Contact Sheet</h2>
<p>Atlas: ${atlasW}×${atlasH}px — ${manifest.sprites.length} entries</p>
<img src="../public/atlas.png" style="border:1px solid rgba(232,226,208,0.3);max-width:100%;image-rendering:pixelated;" />
<hr style="border-color:rgba(232,226,208,0.2);margin:16px 0;" />
<div>${htmlRows.join('')}</div>
</body></html>`;

  writeFileSync(OUT_HTML, html);

  console.log(`[atlas] Built ${manifest.sprites.length} sprites → ${OUT_PNG}`);
  console.log(`[atlas] Manifest → ${OUT_JSON}`);
  console.log(`[atlas] Preview  → ${OUT_HTML}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
