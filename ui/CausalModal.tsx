import React from 'react';
import { traceCausalChain } from '@sim/causal';
import type { CausalEvent } from '@sim/types';

interface CausalModalProps {
  eventId: string;
  events: readonly CausalEvent[];
  onClose: () => void;
}

export const CausalModal: React.FC<CausalModalProps> = ({ eventId, events, onClose }) => {
  const chain = traceCausalChain(events, eventId);
  if (chain.length === 0) return null;

  return (
    <div style={styles.backdrop} onClick={onClose} data-testid="causal-modal">
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.header}>
          <span style={styles.title}>CAUSAL TRACE INSPECTOR</span>
          <button onClick={onClose} style={styles.closeBtn}>✕</button>
        </div>

        <div style={styles.body}>
          {chain.map((node, idx) => (
            <div key={node.event.id} style={styles.step}>
              <div style={styles.meta}>
                <span style={styles.depth}>DEPTH {node.depth} · T+{node.event.tick}</span>
                <span style={styles.cat}>{node.event.category.toUpperCase()}</span>
              </div>
              <div style={styles.summary}>{node.event.summary}</div>
              {Object.keys(node.event.metrics).length > 0 && (
                <div style={styles.metrics}>
                  {Object.entries(node.event.metrics).map(([k, v]) => (
                    <span key={k} style={styles.metric}>
                      {k}: <strong>{typeof v === 'number' ? v.toFixed(3) : String(v)}</strong>
                    </span>
                  ))}
                </div>
              )}
              {idx < chain.length - 1 && <div style={styles.arrow}>↓ CAUSES</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  backdrop: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(14,17,21,0.78)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  modal: {
    width: 540,
    maxHeight: '80vh',
    background: '#1b2026',
    border: '1px solid rgba(232,226,208,0.35)',
    borderRadius: 2,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 14px',
    borderBottom: '1px solid rgba(232,226,208,0.25)',
  },
  title: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 11,
    letterSpacing: '0.1em',
    color: '#d9a441',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#e8e2d0',
    fontSize: 14,
    padding: '0 4px',
  },
  body: {
    padding: 14,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  step: {
    background: '#14181d',
    border: '1px solid rgba(232,226,208,0.18)',
    padding: '8px 10px',
    borderRadius: 2,
  },
  meta: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  depth: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    color: '#2f6f73',
  },
  cat: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    color: '#d9a441',
  },
  summary: {
    fontFamily: "'IBM Plex Sans', sans-serif",
    fontSize: 12,
    color: '#e8e2d0',
    lineHeight: 1.45,
  },
  metrics: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px 10px',
    marginTop: 6,
  },
  metric: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    color: 'rgba(232,226,208,0.55)',
  },
  arrow: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    color: 'rgba(232,226,208,0.4)',
    marginTop: 6,
    textAlign: 'center',
  },
};
