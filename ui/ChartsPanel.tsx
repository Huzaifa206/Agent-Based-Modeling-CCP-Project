import React from 'react';
import type { HistoryPoint } from '../src/store';

interface ChartsPanelProps {
  history: HistoryPoint[];
}

interface SeriesSpec {
  key: keyof HistoryPoint;
  label: string;
  unit: string;
  color: string;
  decimals: number;
}

const SERIES: SeriesSpec[] = [
  { key: 'crudeIndex', label: 'BRENT PROXY', unit: '$/bbl', color: '#2f6f73', decimals: 1 },
  { key: 'lngIndex', label: 'LNG (JKM)', unit: '$/MMBtu', color: '#d9a441', decimals: 2 },
  { key: 'grainIndex', label: 'WHEAT', unit: '$/t', color: '#c9c0a4', decimals: 0 },
  { key: 'freightIndex', label: 'FREIGHT INDEX', unit: 'pts', color: '#5b8c6a', decimals: 1 },
  { key: 'warRiskPct', label: 'WAR-RISK PREM.', unit: '%', color: '#8a2b2b', decimals: 2 },
  { key: 'globalTradeStress', label: 'TRADE STRESS', unit: '/100', color: '#d9a441', decimals: 1 },
];

export const ChartsPanel: React.FC<ChartsPanelProps> = ({ history }) => {
  if (history.length === 0) {
    return (
      <div style={styles.empty}>Step or play simulation to record time series.</div>
    );
  }

  return (
    <div style={styles.container} data-testid="charts-panel">
      {SERIES.map((s) => {
        const vals = history.map((h) => Number(h[s.key]));
        const current = vals[vals.length - 1] ?? 0;
        const first = vals[0] ?? current;
        const delta = current - first;
        const min = Math.min(...vals);
        const max = Math.max(...vals);
        const span = Math.max(1e-4, max - min);

        const w = 236;
        const h = 44;
        const pad = 4;

        const pts = vals.map((v, idx) => {
          const x = vals.length === 1 ? w / 2 : pad + (idx / (vals.length - 1)) * (w - pad * 2);
          const y = h - pad - ((v - min) / span) * (h - pad * 2);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        });

        return (
          <div key={s.key} style={styles.card}>
            <div style={styles.cardTop}>
              <span style={styles.label}>{s.label}</span>
              <span style={styles.value}>
                {current.toFixed(s.decimals)} <span style={styles.unit}>{s.unit}</span>
              </span>
            </div>
            <svg width={w} height={h} style={styles.svg}>
              <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke="rgba(232,226,208,0.1)" strokeDasharray="2 2" />
              {vals.length > 1 ? (
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth="1.6"
                  points={pts.join(' ')}
                />
              ) : (
                <circle cx={w / 2} cy={h / 2} r={2.5} fill={s.color} />
              )}
            </svg>
            <div style={styles.cardFoot}>
              <span>MIN {min.toFixed(s.decimals)}</span>
              <span style={{ color: delta > 0.05 ? '#d9a441' : delta < -0.05 ? '#5b8c6a' : 'rgba(232,226,208,0.45)' }}>
                {delta >= 0 ? '+' : ''}
                {delta.toFixed(s.decimals)}
              </span>
              <span>MAX {max.toFixed(s.decimals)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '8px 12px',
    overflowY: 'auto',
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  empty: {
    padding: 16,
    color: 'rgba(232,226,208,0.35)',
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 11,
  },
  card: {
    background: '#14181d',
    border: '1px solid rgba(232,226,208,0.2)',
    borderRadius: 2,
    padding: '6px 8px',
  },
  cardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 4,
  },
  label: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    letterSpacing: '0.08em',
    color: 'rgba(232,226,208,0.55)',
  },
  value: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 12,
    color: '#e8e2d0',
    fontVariantNumeric: 'tabular-nums',
  },
  unit: {
    fontSize: 9,
    color: 'rgba(232,226,208,0.45)',
  },
  svg: {
    display: 'block',
    width: '100%',
    height: 44,
  },
  cardFoot: {
    display: 'flex',
    justifyContent: 'space-between',
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    color: 'rgba(232,226,208,0.4)',
    marginTop: 2,
    fontVariantNumeric: 'tabular-nums',
  },
};
