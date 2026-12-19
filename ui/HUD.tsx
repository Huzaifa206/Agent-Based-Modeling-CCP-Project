import React from 'react';
import type { SimSnapshot } from '@sim/types';

interface HUDProps {
  snapshot: SimSnapshot | null;
  speed: 0 | 1 | 4 | 16;
  muted: boolean;
  ambientVolume: number;
  onSetSpeed: (s: 0 | 1 | 4 | 16) => void;
  onStep: () => void;
  onToggleMute: () => void;
  onChangeVolume: (v: number) => void;
}

function fmt(n: number, dec = 2): string {
  return n.toFixed(dec);
}

function stressColor(v: number): string {
  if (v > 85) return '#8a2b2b';
  if (v > 65) return '#d9a441';
  return '#5b8c6a';
}

const PauseIcon: React.FC = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">
    <rect x="2" y="1.5" width="2.2" height="7" />
    <rect x="5.8" y="1.5" width="2.2" height="7" />
  </svg>
);

const StepIcon: React.FC = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">
    <polygon points="1.5,1.5 6.5,5 1.5,8.5" />
    <rect x="7.2" y="1.5" width="1.6" height="7" />
  </svg>
);

const AudioIcon: React.FC<{ muted: boolean }> = ({ muted }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
    <polygon points="1.5,4.5 4,4.5 6.5,2.2 6.5,9.8 4,7.5 1.5,7.5" fill="currentColor" stroke="none" />
    {muted ? (
      <path d="M8.5 4.2 L11 7.8 M11 4.2 L8.5 7.8" stroke="#8a2b2b" strokeWidth="1.4" />
    ) : (
      <path d="M8.3 4.2 A2.4 2.4 0 0 1 8.3 7.8 M9.9 2.9 A4.2 4.2 0 0 1 9.9 9.1" />
    )}
  </svg>
);

export const HUD: React.FC<HUDProps> = ({
  snapshot,
  speed,
  muted,
  ambientVolume,
  onSetSpeed,
  onStep,
  onToggleMute,
  onChangeVolume,
}) => {
  const crude = snapshot?.markets.crude;
  const lng = snapshot?.markets.lng;
  const grain = snapshot?.markets.grain;
  const stress = snapshot?.globalTradeStress ?? 0;
  const freight = snapshot?.globalFreightIndex ?? 100;
  const warRisk = snapshot?.avgWarRiskPremiumPct ?? 0.25;
  const date = snapshot?.date ?? '—';
  const tick = snapshot?.tick ?? 0;

  const speeds: Array<0 | 1 | 4 | 16> = [0, 1, 4, 16];
  const speedLabels: Record<number, React.ReactNode> = {
    0: <PauseIcon />,
    1: '1×',
    4: '4×',
    16: '16×',
  };

  return (
    <header style={styles.hud}>
      {/* Date & Tick */}
      <div style={styles.dateBlock}>
        <span style={styles.label}>SIM DATE</span>
        <span style={{ ...styles.mono, fontSize: '13px' }}>{date}</span>
        <span style={{ ...styles.mono, fontSize: '11px', color: '#4a525c', marginTop: 1 }}>T+{tick}</span>
      </div>

      <div style={styles.divider} />

      {/* Crude Index */}
      <div style={styles.ticker}>
        <span style={styles.label}>BRENT PROXY</span>
        <span style={{ ...styles.mono, fontSize: '14px' }}>
          {crude ? fmt(crude.indexValue, 1) : '—'} <span style={styles.unit}>$/bbl</span>
        </span>
      </div>

      {/* LNG Index */}
      <div style={styles.ticker}>
        <span style={styles.label}>LNG (JKM)</span>
        <span style={{ ...styles.mono, fontSize: '14px' }}>
          {lng ? fmt(lng.indexValue, 2) : '—'} <span style={styles.unit}>$/MMBtu</span>
        </span>
      </div>

      {/* Grain Index */}
      <div style={styles.ticker}>
        <span style={styles.label}>WHEAT</span>
        <span style={{ ...styles.mono, fontSize: '14px' }}>
          {grain ? fmt(grain.indexValue, 0) : '—'} <span style={styles.unit}>$/t</span>
        </span>
      </div>

      {/* Freight Index */}
      <div style={styles.ticker}>
        <span style={styles.label}>FREIGHT IDX</span>
        <span style={{ ...styles.mono, fontSize: '14px', color: freight > 130 ? '#d9a441' : '#e8e2d0' }}>
          {fmt(freight, 1)}
        </span>
      </div>

      {/* War Risk */}
      <div style={styles.ticker}>
        <span style={styles.label}>WAR RISK</span>
        <span style={{ ...styles.mono, fontSize: '14px', color: warRisk > 1.2 ? '#8a2b2b' : warRisk > 0.6 ? '#d9a441' : '#e8e2d0' }}>
          {fmt(warRisk, 2)}%
        </span>
      </div>

      {/* Trade Stress */}
      <div style={styles.ticker}>
        <span style={styles.label}>TRADE STRESS</span>
        <span style={{ ...styles.mono, fontSize: '14px', color: stressColor(stress) }}>
          {fmt(stress, 1)}
        </span>
      </div>

      <div style={{ flex: 1 }} />

      {/* Time controls */}
      <div style={styles.controls}>
        {speeds.map((s) => (
          <button
            key={s}
            onClick={() => (s === 0 ? onSetSpeed(0) : onSetSpeed(s))}
            className={speed === s ? 'active' : ''}
            style={styles.speedBtn}
            title={s === 0 ? 'Pause' : `${s}× speed`}
            data-testid={`btn-speed-${s}`}
          >
            {speedLabels[s]}
          </button>
        ))}
        <button onClick={onStep} style={styles.speedBtn} title="Step one tick" data-testid="btn-step">
          <StepIcon />
        </button>
      </div>

      {/* Audio controls */}
      <div style={styles.audioBox}>
        <button
          onClick={onToggleMute}
          style={{ ...styles.speedBtn, width: '28px' }}
          title={muted ? 'Unmute audio' : 'Mute audio'}
          data-testid="btn-mute"
        >
          <AudioIcon muted={muted} />
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={muted ? 0 : ambientVolume}
          onChange={(e) => onChangeVolume(Number(e.target.value))}
          style={styles.slider}
          aria-label="Ambient volume"
        />
      </div>

      {/* Disclaimer */}
      <div style={styles.disclaimer}>ILLUSTRATIVE SIMULATION — NOT A FORECAST</div>
    </header>
  );
};

const styles: Record<string, React.CSSProperties> = {
  hud: {
    display: 'flex',
    alignItems: 'center',
    gap: '0px',
    height: '54px',
    background: '#1b2026',
    borderBottom: '1px solid rgba(232,226,208,0.3)',
    padding: '0 12px',
    flexShrink: 0,
    overflowX: 'auto',
    overflowY: 'hidden',
  },
  dateBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
    paddingRight: 12,
    flexShrink: 0,
    whiteSpace: 'nowrap',
  },
  ticker: {
    display: 'flex',
    flexDirection: 'column',
    gap: 0,
    padding: '0 12px',
    borderLeft: '1px solid rgba(232,226,208,0.15)',
    minWidth: 96,
    flexShrink: 0,
    whiteSpace: 'nowrap',
  },
  label: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: '9px',
    color: 'rgba(232,226,208,0.5)',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    lineHeight: 1.4,
    whiteSpace: 'nowrap',
  },
  mono: {
    fontFamily: "'IBM Plex Mono', monospace",
    color: '#e8e2d0',
    fontVariantNumeric: 'tabular-nums',
    lineHeight: 1.3,
    whiteSpace: 'nowrap',
  },
  unit: {
    fontSize: '10px',
    color: 'rgba(232,226,208,0.5)',
    whiteSpace: 'nowrap',
  },
  divider: {
    width: '1px',
    height: '30px',
    background: 'rgba(232,226,208,0.3)',
    margin: '0 4px',
    flexShrink: 0,
  },
  controls: {
    display: 'flex',
    gap: '4px',
    padding: '0 10px',
    borderLeft: '1px solid rgba(232,226,208,0.15)',
    flexShrink: 0,
  },
  speedBtn: {
    width: '32px',
    height: '28px',
    fontSize: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  audioBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '0 10px',
    borderLeft: '1px solid rgba(232,226,208,0.15)',
    flexShrink: 0,
  },
  slider: {
    width: '54px',
    accentColor: '#2f6f73',
    cursor: 'pointer',
  },
  disclaimer: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: '8px',
    color: 'rgba(232,226,208,0.3)',
    letterSpacing: '0.06em',
    padding: '0 8px',
    borderLeft: '1px solid rgba(232,226,208,0.1)',
    writingMode: 'horizontal-tb',
    whiteSpace: 'nowrap',
  },
};
