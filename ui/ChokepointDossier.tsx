import React from 'react';
import type { ChokepointState, PipelineBypass, SimSnapshot } from '@sim/types';

interface ChokepointDossierProps {
  chokepointId: string;
  snapshot: SimSnapshot;
  onClose: () => void;
  onLocate?: (lon: number, lat: number, cameraZ?: number) => void;
}

const STATUS_COLOR: Record<string, string> = {
  open: '#5b8c6a',
  harassed: '#d9a441',
  restricted: '#d9a441',
  closed: '#8a2b2b',
};

export const ChokepointDossier: React.FC<ChokepointDossierProps> = ({
  chokepointId,
  snapshot,
  onClose,
  onLocate,
}) => {
  const cp = snapshot.chokepoints[chokepointId] as ChokepointState | undefined;
  if (!cp) return null;

  const bypasses = Object.values(snapshot.bypasses).filter(
    (bp) => bp.bypassesChokepointId === chokepointId,
  ) as PipelineBypass[];

  const affectedFlows = snapshot.flows
    .filter((f) => f.chokepointsTraversed.includes(chokepointId))
    .sort((a, b) => b.allocatedKt - a.allocatedKt)
    .slice(0, 8);

  const bypassFlows = snapshot.flows
    .filter((f) => f.bypassUsedId && bypasses.some((b) => b.id === f.bypassUsedId))
    .sort((a, b) => b.allocatedKt - a.allocatedKt)
    .slice(0, 6);

  return (
    <aside style={styles.panel} data-testid="chokepoint-dossier">
      <div style={styles.header}>
        <div>
          <div style={styles.title}>{cp.name}</div>
          <div style={styles.meta}>
            {cp.type.toUpperCase()} · {cp.coordinates[1].toFixed(2)}°, {cp.coordinates[0].toFixed(2)}°
          </div>
          {onLocate && (
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <button
                onClick={() => onLocate(cp.coordinates[0], cp.coordinates[1], 1.38)}
                style={{ fontSize: 9, padding: '2px 6px', fontFamily: "'IBM Plex Mono', monospace" }}
              >
                FOCUS THEATRE
              </button>
              <button
                onClick={() => onLocate(cp.coordinates[0], cp.coordinates[1], 1.15)}
                style={{ fontSize: 9, padding: '2px 6px', fontFamily: "'IBM Plex Mono', monospace" }}
              >
                ZOOM L3
              </button>
            </div>
          )}
        </div>
        <button onClick={onClose} style={styles.closeBtn} title="Close">
          ✕
        </button>
      </div>

      <div style={styles.scroll}>
        <section style={styles.section}>
          <div style={styles.sectionTitle}>CORRIDOR STATUS</div>
          <div style={styles.row}>
            <span style={styles.key}>Status</span>
            <span
              style={{
                ...styles.mono,
                color: STATUS_COLOR[cp.status] ?? '#e8e2d0',
                fontWeight: 600,
              }}
            >
              {cp.status.toUpperCase()}
            </span>
          </div>
          <div style={styles.row}>
            <span style={styles.key}>Throughput Cap.</span>
            <span style={styles.mono}>{(cp.capacityFraction * 100).toFixed(0)}%</span>
          </div>
          <div style={styles.row}>
            <span style={styles.key}>Base Capacity</span>
            <span style={styles.mono}>{cp.baseWeeklyCapacityKt.toLocaleString()} kt/wk</span>
          </div>
          <div style={styles.row}>
            <span style={styles.key}>Risk Index</span>
            <span
              style={{
                ...styles.mono,
                color: cp.riskIndex > 0.6 ? '#8a2b2b' : cp.riskIndex > 0.25 ? '#d9a441' : '#5b8c6a',
              }}
            >
              {(cp.riskIndex * 100).toFixed(0)}%
            </span>
          </div>
          <div style={styles.row}>
            <span style={styles.key}>War-Risk Add</span>
            <span style={styles.mono}>+{(cp.warRiskPremiumAdd * 100).toFixed(2)}%</span>
          </div>
          <div style={styles.row}>
            <span style={styles.key}>Controller</span>
            <span style={styles.mono}>{cp.controllerIso3 ?? 'INTL / MULTI'}</span>
          </div>
          <div style={styles.row}>
            <span style={styles.key}>Incidents</span>
            <span style={styles.mono}>{cp.incidentCount}</span>
          </div>
        </section>

        {bypasses.length > 0 && (
          <section style={styles.section}>
            <div style={styles.sectionTitle}>PIPELINE BYPASSES</div>
            {bypasses.map((bp) => {
              const utilPct =
                bp.weeklyCapacityKt > 0
                  ? Math.min(100, (bp.utilizedWeeklyKt / bp.weeklyCapacityKt) * 100)
                  : 0;
              return (
                <div key={bp.id} style={{ marginBottom: 8 }}>
                  <div style={{ ...styles.key, color: '#e8e2d0', marginBottom: 2 }}>{bp.name}</div>
                  <div style={styles.row}>
                    <span style={{ ...styles.key, fontSize: 10 }}>
                      {bp.originPort} → {bp.destinationCoast}
                    </span>
                    <span style={styles.mono}>
                      {Math.round(bp.utilizedWeeklyKt)}/{bp.weeklyCapacityKt} kt
                    </span>
                  </div>
                  <div style={styles.barTrack}>
                    <div
                      style={{
                        width: `${utilPct}%`,
                        height: '100%',
                        background: utilPct > 85 ? '#d9a441' : '#2f6f73',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {affectedFlows.length > 0 && (
          <section style={styles.section}>
            <div style={styles.sectionTitle}>ACTIVE TRANSIT FLOWS</div>
            {affectedFlows.map((f, idx) => (
              <div key={idx} style={styles.row}>
                <span style={styles.key}>
                  {f.exporter} → {f.importer} ({f.commodity.toUpperCase()})
                </span>
                <span style={styles.mono}>{Math.round(f.allocatedKt)} kt</span>
              </div>
            ))}
          </section>
        )}

        {bypassFlows.length > 0 && (
          <section style={styles.section}>
            <div style={styles.sectionTitle}>DIVERTED VIA BYPASS</div>
            {bypassFlows.map((f, idx) => (
              <div key={idx} style={styles.row}>
                <span style={{ ...styles.key, color: '#d9a441' }}>
                  {f.exporter} → {f.importer} ({f.commodity.toUpperCase()})
                </span>
                <span style={styles.mono}>{Math.round(f.allocatedKt)} kt</span>
              </div>
            ))}
          </section>
        )}
      </div>
    </aside>
  );
};

const styles: Record<string, React.CSSProperties> = {
  panel: {
    width: 280,
    flexShrink: 0,
    background: '#1b2026',
    borderRight: '1px solid rgba(232,226,208,0.3)',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: '10px 12px 8px',
    borderBottom: '1px solid rgba(232,226,208,0.3)',
  },
  title: {
    fontFamily: "'Source Serif 4', serif",
    fontSize: 15,
    color: '#e8e2d0',
    fontWeight: 600,
  },
  meta: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 10,
    color: 'rgba(232,226,208,0.5)',
    marginTop: 2,
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: 'rgba(232,226,208,0.5)',
    cursor: 'pointer',
    fontSize: 14,
    padding: '0 4px',
  },
  scroll: {
    overflowY: 'auto',
    flex: 1,
    padding: '8px 0',
  },
  section: {
    padding: '6px 12px 8px',
    borderBottom: '1px solid rgba(232,226,208,0.1)',
  },
  sectionTitle: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    letterSpacing: '0.1em',
    color: 'rgba(232,226,208,0.4)',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '2px 0',
    gap: 8,
  },
  key: {
    fontFamily: "'IBM Plex Sans', sans-serif",
    fontSize: 11,
    color: 'rgba(232,226,208,0.65)',
    flexShrink: 0,
  },
  mono: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 11,
    color: '#e8e2d0',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'right',
  },
  barTrack: {
    marginTop: 4,
    height: 4,
    background: '#14181d',
    border: '1px solid rgba(232,226,208,0.2)',
    borderRadius: 1,
  },
};
