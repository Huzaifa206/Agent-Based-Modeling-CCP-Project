import React, { useState } from 'react';
import type { CommodityId, SimSnapshot } from '@sim/types';

interface TradeSankeyProps {
  snapshot: SimSnapshot | null;
  selectedCountry: string | null;
  onSelectCountry: (iso3: string) => void;
}

export const TradeSankey: React.FC<TradeSankeyProps> = ({
  snapshot,
  selectedCountry,
  onSelectCountry,
}) => {
  const [commodity, setCommodity] = useState<CommodityId>('crude');

  if (!snapshot) return null;

  const flows = snapshot.flows
    .filter((f) => f.commodity === commodity && f.allocatedKt > 5)
    .filter((f) => !selectedCountry || f.exporter === selectedCountry || f.importer === selectedCountry)
    .sort((a, b) => b.allocatedKt - a.allocatedKt)
    .slice(0, 18);

  const exporters = new Map<string, number>();
  const modes = new Map<string, number>();
  const importers = new Map<string, number>();

  const getMode = (f: (typeof flows)[number]): string => {
    if (f.bypassUsedId) return 'BYPASS';
    if (f.leakageKt > 5) return 'LEAKAGE';
    if (f.chokepointsTraversed.includes('cape_of_good_hope')) return 'CAPE DETOUR';
    if (f.chokepointsTraversed.length > 0) return 'CHOKEPOINT';
    return 'DIRECT';
  };

  for (const f of flows) {
    exporters.set(f.exporter, (exporters.get(f.exporter) ?? 0) + f.allocatedKt);
    const m = getMode(f);
    modes.set(m, (modes.get(m) ?? 0) + f.allocatedKt);
    importers.set(f.importer, (importers.get(f.importer) ?? 0) + f.allocatedKt);
  }

  const W = 760;
  const H = 460;
  const PAD_Y = 24;
  const BAR_W = 14;
  const X_EXP = 72;
  const X_MOD = 370;
  const X_IMP = 670;

  const layoutColumn = (entries: Array<[string, number]>, gap = 10) => {
    const totalVal = Math.max(1, entries.reduce((acc, [, v]) => acc + v, 0));
    const availH = H - PAD_Y * 2 - Math.max(0, entries.length - 1) * gap;
    let y = PAD_Y;
    const map = new Map<string, { y: number; h: number; total: number; cursor: number }>();
    for (const [key, val] of entries) {
      const h = Math.max(12, (val / totalVal) * availH);
      map.set(key, { y, h, total: val, cursor: y });
      y += h + gap;
    }
    return map;
  };

  const expNodes = layoutColumn(Array.from(exporters.entries()).sort((a, b) => b[1] - a[1]));
  const modNodes = layoutColumn(Array.from(modes.entries()).sort((a, b) => b[1] - a[1]), 18);
  const impNodes = layoutColumn(Array.from(importers.entries()).sort((a, b) => b[1] - a[1]));

  const modeColor = (m: string): string => {
    if (m === 'BYPASS') return '#d9a441';
    if (m === 'LEAKAGE') return '#8a2b2b';
    if (m === 'CAPE DETOUR') return '#a87c29';
    if (m === 'CHOKEPOINT') return '#2f6f73';
    return '#5b8c6a';
  };

  const cubicBand = (x1: number, y1: number, x2: number, y2: number, h1: number, h2: number) => {
    const cx = (x1 + x2) / 2;
    return [
      `M ${x1} ${y1}`,
      `C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`,
      `L ${x2} ${y2 + h2}`,
      `C ${cx} ${y2 + h2}, ${cx} ${y1 + h1}, ${x1} ${y1 + h1}`,
      'Z',
    ].join(' ');
  };

  return (
    <div style={styles.root} data-testid="trade-sankey">
      <div style={styles.header}>
        <div>
          <span style={styles.title}>BILATERAL TRADE FLOW SANKEY</span>
          <span style={styles.sub}>
            {selectedCountry ? ` · FILTERED: ${selectedCountry}` : ' · TOP GLOBAL FLOWS (kt/wk)'}
          </span>
        </div>
        <div style={styles.filters}>
          {(['crude', 'lng', 'grain'] as CommodityId[]).map((c) => (
            <button
              key={c}
              onClick={() => setCommodity(c)}
              className={commodity === c ? 'active' : ''}
              style={styles.btn}
            >
              {c.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div style={styles.canvas}>
        {flows.length === 0 ? (
          <div style={styles.empty}>No active {commodity} flows above 5 kt/wk for this filter.</div>
        ) : (
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: '100%', maxHeight: 520 }}>
            <text x={X_EXP} y={14} fill="rgba(232,226,208,0.45)" fontSize="9" fontFamily="IBM Plex Mono">
              EXPORTERS
            </text>
            <text x={X_MOD - 10} y={14} fill="rgba(232,226,208,0.45)" fontSize="9" fontFamily="IBM Plex Mono">
              ROUTING MODE
            </text>
            <text x={X_IMP - 16} y={14} fill="rgba(232,226,208,0.45)" fontSize="9" fontFamily="IBM Plex Mono">
              IMPORTERS
            </text>

            {/* Ribbons: Exporter -> Mode -> Importer */}
            {flows.map((f, idx) => {
              const m = getMode(f);
              const eN = expNodes.get(f.exporter)!;
              const mN = modNodes.get(m)!;
              const iN = impNodes.get(f.importer)!;

              const eh = Math.max(2, (f.allocatedKt / eN.total) * eN.h);
              const mh = Math.max(2, (f.allocatedKt / mN.total) * mN.h);
              const ih = Math.max(2, (f.allocatedKt / iN.total) * iN.h);

              const ey = eN.cursor;
              const my = mN.cursor;
              const iy = iN.cursor;

              eN.cursor += eh;
              mN.cursor += mh;
              iN.cursor += ih;

              const col = modeColor(m);

              return (
                <g key={idx}>
                  <path
                    d={cubicBand(X_EXP + BAR_W, ey, X_MOD, my, eh, mh)}
                    fill={col}
                    fillOpacity={0.38}
                  >
                    <title>{`${f.exporter} → ${f.importer} (${m}): ${Math.round(f.allocatedKt)} kt/wk`}</title>
                  </path>
                  <path
                    d={cubicBand(X_MOD + BAR_W, my, X_IMP, iy, mh, ih)}
                    fill={col}
                    fillOpacity={0.38}
                  >
                    <title>{`${f.exporter} → ${f.importer} (${m}): ${Math.round(f.allocatedKt)} kt/wk`}</title>
                  </path>
                </g>
              );
            })}

            {/* Exporter Nodes */}
            {Array.from(expNodes.entries()).map(([iso, n]) => (
              <g key={iso} style={{ cursor: 'pointer' }} onClick={() => onSelectCountry(iso)}>
                <rect x={X_EXP} y={n.y} width={BAR_W} height={n.h} fill="#c9c0a4" stroke="#14181d" />
                <text x={X_EXP - 8} y={n.y + n.h / 2 + 3} textAnchor="end" fill="#e8e2d0" fontSize="10" fontFamily="IBM Plex Mono">
                  {iso} ({Math.round(n.total)})
                </text>
              </g>
            ))}

            {/* Mode Nodes */}
            {Array.from(modNodes.entries()).map(([mode, n]) => (
              <g key={mode}>
                <rect x={X_MOD} y={n.y} width={BAR_W} height={n.h} fill={modeColor(mode)} stroke="#14181d" />
                <text x={X_MOD + BAR_W / 2} y={n.y - 4} textAnchor="middle" fill="#e8e2d0" fontSize="9" fontFamily="IBM Plex Mono">
                  {mode} ({Math.round(n.total)})
                </text>
              </g>
            ))}

            {/* Importer Nodes */}
            {Array.from(impNodes.entries()).map(([iso, n]) => (
              <g key={iso} style={{ cursor: 'pointer' }} onClick={() => onSelectCountry(iso)}>
                <rect x={X_IMP} y={n.y} width={BAR_W} height={n.h} fill="#2f6f73" stroke="#14181d" />
                <text x={X_IMP + BAR_W + 8} y={n.y + n.h / 2 + 3} textAnchor="start" fill="#e8e2d0" fontSize="10" fontFamily="IBM Plex Mono">
                  {iso} ({Math.round(n.total)})
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  root: {
    width: '100%',
    height: '100%',
    background: '#14181d',
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 16px',
    borderBottom: '1px solid rgba(232,226,208,0.2)',
    background: '#1b2026',
  },
  title: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 11,
    letterSpacing: '0.1em',
    color: '#e8e2d0',
  },
  sub: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 10,
    color: 'rgba(232,226,208,0.5)',
  },
  filters: { display: 'flex', gap: 6 },
  btn: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 10,
    padding: '3px 10px',
  },
  canvas: {
    flex: 1,
    padding: 16,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'auto',
  },
  empty: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 12,
    color: 'rgba(232,226,208,0.45)',
  },
};
