import React from 'react';
import { validateScenario } from '@data/loader';
import type { ScenarioConfig } from '@sim/types';
import hormuzScenario from '@scenarios/hormuz_closure.json';
import taiwanScenario from '@scenarios/taiwan_strait.json';
import redSeaScenario from '@scenarios/red_sea.json';
import blackSeaScenario from '@scenarios/black_sea_grain.json';
import sandboxScenario from '@scenarios/sandbox.json';
import s1Baseline from '@scenarios/s1_baseline.json';
import s2DemandSurge from '@scenarios/s2_demand_surge.json';
import s3ClimateCrisis from '@scenarios/s3_climate_crisis.json';
import s4MultiChokepoint from '@scenarios/s4_multi_chokepoint.json';
import s5AdaptiveResilience from '@scenarios/s5_adaptive_resilience.json';
import s6Friendshoring from '@scenarios/s6_friendshoring.json';

export const SCENARIOS: ScenarioConfig[] = [
  hormuzScenario,
  taiwanScenario,
  redSeaScenario,
  blackSeaScenario,
  sandboxScenario,
  s1Baseline,
  s2DemandSurge,
  s3ClimateCrisis,
  s4MultiChokepoint,
  s5AdaptiveResilience,
  s6Friendshoring,
].map((s) => validateScenario(s));

export type MainViewTab = 'globe' | 'sankey' | 'matrix' | 'dyads';
export type ZoomTier = 'L0 GLOBAL' | 'L1 REGION' | 'L2 THEATRE' | 'L3 PORT';

interface ScenarioBarProps {
  activeScenarioId: string;
  activeTab: MainViewTab;
  zoomTier: ZoomTier;
  onSelectScenario: (scenario: ScenarioConfig) => void;
  onSelectTab: (tab: MainViewTab) => void;
}

export const ScenarioBar: React.FC<ScenarioBarProps> = ({
  activeScenarioId,
  activeTab,
  zoomTier,
  onSelectScenario,
  onSelectTab,
}) => {
  const tabs: Array<{ id: MainViewTab; label: string }> = [
    { id: 'globe', label: 'CART. GLOBE' },
    { id: 'sankey', label: 'TRADE FLOWS' },
    { id: 'matrix', label: 'FLOW MATRIX' },
    { id: 'dyads', label: 'DYAD NETWORK' },
  ];

  return (
    <footer style={styles.bar}>
      <div style={styles.group}>
        <span style={styles.label}>SCENARIO</span>
        <select
          value={activeScenarioId}
          onChange={(e) => {
            const found = SCENARIOS.find((s) => s.id === e.target.value);
            if (found) onSelectScenario(found);
          }}
          style={{
            background: '#14181d',
            color: '#e8e2d0',
            border: '1px solid rgba(232,226,208,0.28)',
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: 10,
            padding: '0 6px',
            height: '24px',
            maxWidth: 190,
            borderRadius: 2,
            flexShrink: 0,
          }}
          aria-label="Scenario selector"
          data-testid="scenario-select"
        >
          {SCENARIOS.map((sc) => (
            <option key={sc.id} value={sc.id}>
              {sc.name.toUpperCase()}
            </option>
          ))}
        </select>
        {SCENARIOS.slice(0, 5).map((sc) => (
          <button
            key={sc.id}
            onClick={() => onSelectScenario(sc)}
            className={activeScenarioId === sc.id ? 'active' : ''}
            style={styles.scBtn}
            title={sc.description}
            data-testid={`scenario-${sc.id}`}
          >
            {sc.name.toUpperCase()}
          </button>
        ))}
      </div>

      <div style={{ flex: 1 }} />

      <div style={styles.group}>
        <span style={styles.label}>LAYER</span>
        <span style={styles.zoomBadge} data-testid="zoom-tier">
          {zoomTier}
        </span>
      </div>

      <div style={styles.divider} />

      <div style={styles.group}>
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => onSelectTab(t.id)}
            className={activeTab === t.id ? 'active' : ''}
            style={styles.tabBtn}
            data-testid={`tab-${t.id}`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </footer>
  );
};

const styles: Record<string, React.CSSProperties> = {
  bar: {
    display: 'flex',
    alignItems: 'center',
    height: '38px',
    background: '#1b2026',
    borderTop: '1px solid rgba(232,226,208,0.3)',
    padding: '0 12px',
    flexShrink: 0,
    gap: '8px',
    overflowX: 'auto',
    overflowY: 'hidden',
  },
  group: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    flexShrink: 0,
    whiteSpace: 'nowrap',
  },
  label: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: '9px',
    color: 'rgba(232,226,208,0.45)',
    letterSpacing: '0.08em',
    marginRight: '4px',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  scBtn: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: '9.5px',
    letterSpacing: '0.04em',
    padding: '0 8px',
    height: '24px',
    lineHeight: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  tabBtn: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: '9.5px',
    letterSpacing: '0.05em',
    padding: '0 9px',
    height: '24px',
    lineHeight: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  zoomBadge: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: '9.5px',
    color: '#d9a441',
    border: '1px solid rgba(217,164,65,0.45)',
    padding: '0 7px',
    height: '22px',
    display: 'inline-flex',
    alignItems: 'center',
    borderRadius: '2px',
    letterSpacing: '0.05em',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  divider: {
    width: '1px',
    height: '18px',
    background: 'rgba(232,226,208,0.2)',
    flexShrink: 0,
  },
};
