import React from 'react';
import type { CausalEvent } from '@sim/types';

interface EventFeedProps {
  events: readonly CausalEvent[];
  onSelectEvent?: (id: string) => void;
}

const CATEGORY_COLOR: Record<string, string> = {
  shock: '#8a2b2b',
  chokepoint: '#d9a441',
  trade: '#2f6f73',
  price: '#c9c0a4',
  stockpile: '#d9a441',
  diplomacy: '#5b8c6a',
  conflict: '#8a2b2b',
};

const CATEGORY_LABEL: Record<string, string> = {
  shock: 'SHOCK',
  chokepoint: 'CHOKEPOINT',
  trade: 'TRADE',
  price: 'PRICE',
  stockpile: 'STOCKPILE',
  diplomacy: 'DIPLO',
  conflict: 'CONFLICT',
};

export const EventFeed: React.FC<EventFeedProps> = ({ events, onSelectEvent }) => {
  const reversed = [...events].reverse().slice(0, 60);

  return (
    <aside style={styles.panel}>
      <div style={styles.header}>
        <span style={styles.title}>SITUATION FEED</span>
        <span style={styles.count}>{events.length} events</span>
      </div>
      <div style={styles.scroll}>
        {reversed.map((ev) => (
          <div
            key={ev.id}
            style={styles.event}
            onClick={() => onSelectEvent?.(ev.id)}
          >
            <div style={styles.eventTop}>
              <span style={{ ...styles.badge, background: CATEGORY_COLOR[ev.category] ?? '#4a525c' }}>
                {CATEGORY_LABEL[ev.category] ?? ev.category.toUpperCase()}
              </span>
              <span style={styles.tick}>T+{ev.tick}</span>
            </div>
            <div style={styles.summary}>{ev.summary}</div>
            {Object.keys(ev.metrics).length > 0 && (
              <div style={styles.metrics}>
                {Object.entries(ev.metrics)
                  .filter(([k]) => k !== 'elasticitySource')
                  .slice(0, 4)
                  .map(([k, v]) => (
                    <span key={k} style={styles.metric}>
                      {k}: <strong>{typeof v === 'number' ? v.toFixed(2) : v}</strong>
                    </span>
                  ))}
              </div>
            )}
          </div>
        ))}
        {reversed.length === 0 && (
          <div style={{ padding: 16, color: 'rgba(232,226,208,0.3)', fontSize: 11 }}>No events yet.</div>
        )}
      </div>
    </aside>
  );
};

const styles: Record<string, React.CSSProperties> = {
  panel: {
    width: '100%',
    flex: 1,
    background: '#1b2026',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 12px',
    borderBottom: '1px solid rgba(232,226,208,0.3)',
  },
  title: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 10,
    letterSpacing: '0.1em',
    color: 'rgba(232,226,208,0.5)',
    textTransform: 'uppercase',
  },
  count: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 10,
    color: 'rgba(232,226,208,0.3)',
  },
  scroll: {
    overflowY: 'auto',
    flex: 1,
  },
  event: {
    padding: '8px 12px',
    borderBottom: '1px solid rgba(232,226,208,0.08)',
    cursor: 'pointer',
    transition: 'background 120ms ease-out',
  },
  eventTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  badge: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 8,
    letterSpacing: '0.08em',
    color: '#14181d',
    padding: '1px 4px',
    borderRadius: 1,
    fontWeight: 700,
  },
  tick: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    color: 'rgba(232,226,208,0.35)',
    marginLeft: 'auto',
  },
  summary: {
    fontFamily: "'IBM Plex Sans', sans-serif",
    fontSize: 11,
    color: 'rgba(232,226,208,0.8)',
    lineHeight: 1.5,
  },
  metrics: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px 8px',
    marginTop: 4,
  },
  metric: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    color: 'rgba(232,226,208,0.4)',
  },
};
