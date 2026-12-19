import React, { useState } from 'react';
import { generateSituationBrief } from '@narrative/briefs';
import type { ManualIntervention, SimSnapshot } from '@sim/types';
import type { HistoryPoint } from '../src/store';
import { EventFeed } from './EventFeed';
import { ChartsPanel } from './ChartsPanel';

interface RightBriefingPanelProps {
  snapshot: SimSnapshot | null;
  history: HistoryPoint[];
  onSelectEvent: (eventId: string) => void;
  onIntervene?: (intervention: Omit<ManualIntervention, 'id' | 'tick'>) => void;
}

type RightTab = 'feed' | 'brief' | 'charts' | 'ops';

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const RightBriefingPanel: React.FC<RightBriefingPanelProps> = ({
  snapshot,
  history,
  onSelectEvent,
  onIntervene,
}) => {
  const [tab, setTab] = useState<RightTab>('feed');

  const briefText = snapshot ? generateSituationBrief(snapshot) : 'Initialising simulation brief…';

  const exportCsv = () => {
    const header = 'tick,date,crudeIndex,lngIndex,grainIndex,gasIndex,fertilizerIndex,semiIndex,freightIndex,warRiskPct,globalTradeStress';
    const lines = history.map((h) =>
      [h.tick, h.date, h.crudeIndex, h.lngIndex, h.grainIndex, h.gasIndex, h.fertilizerIndex, h.semiIndex, h.freightIndex, h.warRiskPct, h.globalTradeStress].join(','),
    );
    downloadText(`geosim-${snapshot?.scenarioId ?? 'run'}-history.csv`, [header, ...lines].join('\n'), 'text/csv');
  };

  const exportJson = () => {
    if (!snapshot) return;
    downloadText(`geosim-${snapshot.scenarioId}-t${snapshot.tick}.json`, JSON.stringify({ snapshot, history }, null, 2), 'application/json');
  };

  return (
    <aside style={styles.panel}>
      <div style={styles.tabBar}>
        {(
          [
            { id: 'feed', label: 'FEED' },
            { id: 'brief', label: 'BRIEF' },
            { id: 'charts', label: 'CHARTS' },
            { id: 'ops', label: 'OPS' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={tab === t.id ? 'active' : ''}
            style={styles.tabBtn}
            data-testid={`right-tab-${t.id}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'feed' && (
        <EventFeed events={snapshot?.recentEvents ?? []} onSelectEvent={onSelectEvent} />
      )}

      {tab === 'brief' && (
        <div style={styles.briefWrap} data-testid="situation-brief">
          <div style={styles.briefHeader}>DECLASSIFIED INTELLIGENCE BRIEF</div>
          <div style={styles.briefBody}>
            {briefText.split('\n\n').map((para, idx) => (
              <p key={idx} style={idx === 0 ? styles.briefLead : styles.briefPara}>
                {para}
              </p>
            ))}
          </div>
          <div style={styles.briefFooter}>
            Generated deterministically from simulation snapshot · No scripted outcomes.
          </div>
        </div>
      )}

      {tab === 'charts' && <ChartsPanel history={history} />}

      {tab === 'ops' && (
        <div style={styles.briefWrap} data-testid="ops-panel">
          <div style={styles.briefHeader}>AGENTS & TELEMETRY</div>
          <div style={{ fontSize: 10, fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.7, color: '#cfd4d8', marginBottom: 10 }}>
            <div>NATIONS: {snapshot ? Object.keys(snapshot.countries).length : 0}</div>
            <div>VESSELS: {snapshot?.agents?.vessels.length ?? 0}</div>
            <div>NAVAL TF: {snapshot?.agents?.navalTaskForces.length ?? 0}</div>
            <div>AIRCRAFT: {snapshot?.agents?.aircraft.length ?? 0}</div>
            <div>PORTS: {snapshot?.agents?.ports.length ?? 0}</div>
            <div>MESSAGES: {snapshot?.messages?.length ?? 0}</div>
            <div>CLIMATE EV: {snapshot?.environmentalEvents?.length ?? 0}</div>
            <div>INTERVENTIONS: {snapshot?.interventions?.length ?? 0}</div>
          </div>

          {onIntervene && (
            <>
              <div style={styles.briefHeader}>MANUAL INTERVENTIONS</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 12 }}>
                <button
                  style={styles.tabBtn}
                  onClick={() =>
                    onIntervene({
                      type: 'chokepoint_status',
                      targetId: 'strait_of_hormuz',
                      value: 'closed',
                      description: 'Operator-triggered Hormuz closure.',
                    })
                  }
                >
                  CLOSE HORMUZ
                </button>
                <button
                  style={styles.tabBtn}
                  onClick={() =>
                    onIntervene({
                      type: 'chokepoint_status',
                      targetId: 'strait_of_hormuz',
                      value: 'open',
                      description: 'Operator-triggered Hormuz reopen.',
                    })
                  }
                >
                  REOPEN HORMUZ
                </button>
                <button
                  style={styles.tabBtn}
                  onClick={() =>
                    onIntervene({
                      type: 'environmental_shock',
                      targetId: 'UKR',
                      value: 'drought',
                      description: 'Operator-triggered wheat belt drought.',
                    })
                  }
                >
                  TRIGGER DROUGHT (UKR)
                </button>
                <button
                  style={styles.tabBtn}
                  onClick={() =>
                    onIntervene({
                      type: 'demand_surge',
                      targetId: 'crude',
                      value: 1.15,
                      description: 'Operator-triggered +15% crude demand surge.',
                    })
                  }
                >
                  CRUDE DEMAND +15%
                </button>
              </div>
            </>
          )}

          <div style={styles.briefHeader}>RESEARCH EXPORTS</div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            <button style={{ ...styles.tabBtn, flex: 1 }} onClick={exportCsv}>EXPORT CSV</button>
            <button style={{ ...styles.tabBtn, flex: 1 }} onClick={exportJson}>EXPORT JSON</button>
          </div>

          <div style={styles.briefHeader}>RECENT DIPLOMATIC MESSAGES</div>
          <div style={{ fontSize: 10, fontFamily: "'IBM Plex Mono', monospace", display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(snapshot?.messages ?? []).slice(-6).reverse().map((m) => (
              <div key={m.id} style={{ borderLeft: '2px solid #d9a441', paddingLeft: 6, color: '#c8ced4' }}>
                <div style={{ color: '#d9a441' }}>T+{m.tick} {m.from}→{m.to} · {m.type}</div>
                <div style={{ fontSize: 9, color: '#9aa2ab' }}>{m.payload}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};

const styles: Record<string, React.CSSProperties> = {
  panel: {
    width: 296,
    flexShrink: 0,
    background: '#1b2026',
    borderLeft: '1px solid rgba(232,226,208,0.3)',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  tabBar: {
    display: 'flex',
    gap: 4,
    padding: '6px 8px',
    borderBottom: '1px solid rgba(232,226,208,0.25)',
    background: '#14181d',
  },
  tabBtn: {
    flex: 1,
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    letterSpacing: '0.07em',
    padding: '4px 0',
  },
  briefWrap: {
    flex: 1,
    overflowY: 'auto',
    padding: '12px 14px',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  briefHeader: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    letterSpacing: '0.1em',
    color: '#d9a441',
    borderBottom: '1px solid rgba(232,226,208,0.2)',
    paddingBottom: 6,
  },
  briefBody: {
    flex: 1,
  },
  briefLead: {
    fontFamily: "'Source Serif 4', serif",
    fontSize: 13,
    fontWeight: 600,
    color: '#e8e2d0',
    margin: '0 0 10px 0',
    lineHeight: 1.45,
  },
  briefPara: {
    fontFamily: "'Source Serif 4', serif",
    fontSize: 12.5,
    color: 'rgba(232,226,208,0.85)',
    margin: '0 0 10px 0',
    lineHeight: 1.55,
  },
  briefFooter: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 8.5,
    color: 'rgba(232,226,208,0.35)',
    borderTop: '1px solid rgba(232,226,208,0.12)',
    paddingTop: 6,
  },
};
