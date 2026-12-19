import React, { useState } from 'react';
import type { CommodityId, SimSnapshot } from '@sim/types';

interface TradeMatrixProps {
  snapshot: SimSnapshot | null;
  onSelectCountry: (iso3: string) => void;
}

export const TradeMatrix: React.FC<TradeMatrixProps> = ({ snapshot, onSelectCountry }) => {
  const [commodity, setCommodity] = useState<CommodityId | 'all'>('all');

  if (!snapshot) return null;

  const isos = Object.keys(snapshot.countries).sort();
  const matrix = new Map<string, { kt: number; bypassKt: number; leakageKt: number }>();
  let maxVal = 1;

  for (const f of snapshot.flows) {
    if (commodity !== 'all' && f.commodity !== commodity) continue;
    const key = `${f.exporter}->${f.importer}`;
    const cur = matrix.get(key) ?? { kt: 0, bypassKt: 0, leakageKt: 0 };
    cur.kt += f.allocatedKt;
    if (f.bypassUsedId) cur.bypassKt += f.allocatedKt;
    cur.leakageKt += f.leakageKt;
    matrix.set(key, cur);
    if (cur.kt > maxVal) maxVal = cur.kt;
  }

  const relMap = new Map(snapshot.relations.map((r) => [`${r.from}->${r.to}`, r]));

  return (
    <div style={styles.root} data-testid="trade-matrix">
      <div style={styles.header}>
        <div>
          <span style={styles.title}>BILATERAL TRADE MATRIX (EXPORTER ROW → IMPORTER COL, kt/wk)</span>
        </div>
        <div style={styles.filters}>
          {(['all', 'crude', 'lng', 'grain'] as const).map((c) => (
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

      <div style={styles.tableWrap}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.corner}>EXP \ IMP</th>
              {isos.map((imp) => (
                <th
                  key={imp}
                  style={styles.colHead}
                  onClick={() => onSelectCountry(imp)}
                  title={`Inspect ${imp}`}
                >
                  {imp}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isos.map((exp) => (
              <tr key={exp}>
                <td
                  style={styles.rowHead}
                  onClick={() => onSelectCountry(exp)}
                  title={`Inspect ${exp}`}
                >
                  {exp}
                </td>
                {isos.map((imp) => {
                  if (exp === imp) {
                    return <td key={imp} style={styles.diag}>—</td>;
                  }
                  const cell = matrix.get(`${exp}->${imp}`);
                  const rel = relMap.get(`${imp}->${exp}`);
                  const kt = cell?.kt ?? 0;
                  const ratio = Math.sqrt(kt / maxVal);
                  const sanctioned = (rel?.sanctionLevel ?? 0) > 0.2;
                  const bg =
                    kt > 1
                      ? cell && cell.bypassKt > kt * 0.4
                        ? `rgba(217,164,65,${0.18 + ratio * 0.65})`
                        : `rgba(47,111,115,${0.18 + ratio * 0.7})`
                      : sanctioned
                        ? 'rgba(138,43,43,0.18)'
                        : '#14181d';
                  return (
                    <td
                      key={imp}
                      style={{
                        ...styles.cell,
                        background: bg,
                        border: sanctioned
                          ? '1px solid rgba(138,43,43,0.6)'
                          : '1px solid rgba(232,226,208,0.08)',
                        color: kt > 5 ? '#e8e2d0' : 'rgba(232,226,208,0.22)',
                      }}
                      title={`${exp} → ${imp}: ${Math.round(kt)} kt/wk${sanctioned ? ` (Sanction ${(rel!.sanctionLevel * 100).toFixed(0)}%)` : ''}${cell?.leakageKt ? ` · Leakage ${Math.round(cell.leakageKt)} kt` : ''}`}
                    >
                      {kt >= 1 ? Math.round(kt) : '·'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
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
    letterSpacing: '0.08em',
    color: '#e8e2d0',
  },
  filters: { display: 'flex', gap: 6 },
  btn: { fontFamily: "'IBM Plex Mono', monospace", fontSize: 10, padding: '3px 10px' },
  tableWrap: {
    flex: 1,
    overflow: 'auto',
    padding: 16,
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  table: {
    borderCollapse: 'collapse',
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 10,
    fontVariantNumeric: 'tabular-nums',
  },
  corner: {
    padding: '6px 8px',
    color: 'rgba(232,226,208,0.45)',
    border: '1px solid rgba(232,226,208,0.18)',
    background: '#1b2026',
  },
  colHead: {
    padding: '6px 8px',
    color: '#c9c0a4',
    background: '#1b2026',
    border: '1px solid rgba(232,226,208,0.18)',
    cursor: 'pointer',
    minWidth: 46,
  },
  rowHead: {
    padding: '6px 8px',
    color: '#c9c0a4',
    background: '#1b2026',
    border: '1px solid rgba(232,226,208,0.18)',
    fontWeight: 600,
    cursor: 'pointer',
  },
  diag: {
    background: '#1b2026',
    color: 'rgba(232,226,208,0.2)',
    textAlign: 'center',
    border: '1px solid rgba(232,226,208,0.1)',
  },
  cell: {
    padding: '6px 4px',
    textAlign: 'right',
    minWidth: 46,
  },
};
