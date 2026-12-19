import React from 'react';
import type { CountryState, SimSnapshot } from '@sim/types';

interface DossierProps {
  iso3: string;
  snapshot: SimSnapshot;
  onClose: () => void;
  onLocate?: (lon: number, lat: number, cameraZ?: number) => void;
}

function fmt(n: number, dec = 0): string {
  return n.toFixed(dec);
}

function coverBar(days: number): React.ReactNode {
  const pct = Math.min(100, (days / 90) * 100);
  const color = days < 30 ? '#8a2b2b' : days < 60 ? '#d9a441' : '#5b8c6a';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <div style={{ width: 70, height: 6, background: '#14181d', borderRadius: 1, border: '1px solid rgba(232,226,208,0.2)' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 1 }} />
      </div>
      <span style={styles.mono}>{fmt(days)}d</span>
    </div>
  );
}

export const CountryDossier: React.FC<DossierProps> = ({ iso3, snapshot, onClose, onLocate }) => {
  const country = snapshot.countries[iso3] as CountryState | undefined;
  if (!country) return null;

  const rels = snapshot.relations
    .filter((r) => r.from === iso3)
    .sort((a, b) => b.score - a.score);

  const topAllies = rels.filter((r) => r.score > 30).slice(0, 4);
  const topRivals = rels.filter((r) => r.score < -15).slice(0, 4);

  const imports = snapshot.flows.filter((f) => f.importer === iso3).sort((a, b) => b.allocatedKt - a.allocatedKt).slice(0, 6);

  const rungLabels = ['—', 'Rhetoric', 'Sanctions', 'Tariffs', 'Naval', 'Chokepoint', 'Strikes', 'Open War'];

  return (
    <aside style={styles.panel} data-testid="country-dossier">
      {/* Header */}
      <div style={styles.header}>
        <div>
          <div style={styles.country}>{country.name}</div>
          <div style={styles.meta}>{country.iso3} · {country.region} · <em>{country.archetype}</em></div>
          {onLocate && (
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <button
                onClick={() => onLocate(country.centroid[0], country.centroid[1], 1.45)}
                style={{ fontSize: 9, padding: '2px 6px', fontFamily: "'IBM Plex Mono', monospace" }}
              >
                FOCUS THEATRE
              </button>
              <button
                onClick={() => onLocate(country.centroid[0], country.centroid[1], 1.15)}
                style={{ fontSize: 9, padding: '2px 6px', fontFamily: "'IBM Plex Mono', monospace" }}
              >
                PORT L3
              </button>
            </div>
          )}
        </div>
        <button onClick={onClose} style={styles.closeBtn} title="Close">✕</button>
      </div>

      <div style={styles.scroll}>
        {/* Economy */}
        <section style={styles.section}>
          <div style={styles.sectionTitle}>ECONOMY ({country.illustrative ? 'SIM/PROXY' : 'BASELINE'})</div>
          {country.capital && <div style={styles.row}><span style={styles.key}>Capital</span><span style={styles.mono}>{country.capital}</span></div>}
          <div style={styles.row}><span style={styles.key}>GDP</span><span style={styles.mono}>${fmt(country.gdpUsdBillions)} B</span></div>
          {country.gdpGrowthAnnual !== undefined && <div style={styles.row}><span style={styles.key}>GDP Growth</span><span style={styles.mono}>{fmt(country.gdpGrowthAnnual * 100, 1)}%</span></div>}
          {country.tradeBalanceUsdBillions !== undefined && <div style={styles.row}><span style={styles.key}>Trade Bal.</span><span style={styles.mono}>${fmt(country.tradeBalanceUsdBillions, 1)} B/yr</span></div>}
          {country.debtToGdp !== undefined && <div style={styles.row}><span style={styles.key}>Debt / GDP</span><span style={styles.mono}>{fmt(country.debtToGdp * 100, 0)}%</span></div>}
          {country.industrialCapacity !== undefined && <div style={styles.row}><span style={styles.key}>Ind. Capacity</span><span style={styles.mono}>{fmt(country.industrialCapacity * 100, 0)}%</span></div>}
          <div style={styles.row}><span style={styles.key}>Population</span><span style={styles.mono}>{fmt(country.populationMillions)} M</span></div>
          <div style={styles.row}><span style={styles.key}>Stability</span>
            <span style={{ ...styles.mono, color: country.stability < 50 ? '#8a2b2b' : country.stability < 70 ? '#d9a441' : '#5b8c6a' }}>
              {fmt(country.stability, 1)}
            </span>
          </div>
          <div style={styles.row}><span style={styles.key}>Inflation</span><span style={styles.mono}>{fmt(country.inflationRate * 100, 1)}%</span></div>
          <div style={styles.row}><span style={styles.key}>Currency Press.</span><span style={styles.mono}>{fmt(country.currencyPressure * 100, 0)}%</span></div>
        </section>

        {/* Domestic Conditions */}
        <section style={styles.section}>
          <div style={styles.sectionTitle}>DOMESTIC CONDITIONS</div>
          {country.unemploymentRate !== undefined && <div style={styles.row}><span style={styles.key}>Unemployment</span><span style={styles.mono}>{fmt(country.unemploymentRate * 100, 1)}%</span></div>}
          {country.foodAffordability !== undefined && <div style={styles.row}><span style={styles.key}>Food Afford.</span><span style={styles.mono}>{fmt(country.foodAffordability * 100, 0)}%</span></div>}
          {country.socialUnrest !== undefined && <div style={styles.row}><span style={styles.key}>Social Unrest</span><span style={styles.mono}>{fmt(country.socialUnrest * 100, 0)}%</span></div>}
          {country.govApproval !== undefined && <div style={styles.row}><span style={styles.key}>Gov Approval</span><span style={styles.mono}>{fmt(country.govApproval, 0)}%</span></div>}
          {country.warExhaustion !== undefined && <div style={styles.row}><span style={styles.key}>War Exhaustion</span><span style={styles.mono}>{fmt(country.warExhaustion, 0)}</span></div>}
        </section>

        {/* Stockpile Cover */}
        <section style={styles.section}>
          <div style={styles.sectionTitle}>STOCKPILE COVER (6 COMMODITIES)</div>
          <div style={styles.row}><span style={styles.key}>Crude</span>{coverBar(country.daysOfCover.crude)}</div>
          <div style={styles.row}><span style={styles.key}>LNG</span>{coverBar(country.daysOfCover.lng)}</div>
          <div style={styles.row}><span style={styles.key}>Grain</span>{coverBar(country.daysOfCover.grain)}</div>
          <div style={styles.row}><span style={styles.key}>Nat. Gas</span>{coverBar(country.daysOfCover.natural_gas)}</div>
          <div style={styles.row}><span style={styles.key}>Fertilizer</span>{coverBar(country.daysOfCover.fertilizer)}</div>
          <div style={styles.row}><span style={styles.key}>Semicon.</span>{coverBar(country.daysOfCover.semiconductors)}</div>
        </section>

        {/* Trade dependency */}
        <section style={styles.section}>
          <div style={styles.sectionTitle}>DEPENDENCY</div>
          <div style={styles.row}><span style={styles.key}>Trade Dep. Index</span><span style={styles.mono}>{fmt(country.tradeDependencyIndex * 100, 0)}%</span></div>
          <div style={styles.row}><span style={styles.key}>Chokepoint Exp.</span><span style={styles.mono}>{fmt(country.chokepointExposure * 100, 0)}%</span></div>
          <div style={styles.row}><span style={styles.key}>Food Import</span><span style={styles.mono}>{fmt(country.foodImportShare * 100, 0)}%</span></div>
          <div style={styles.row}><span style={styles.key}>Chip Dep.</span><span style={styles.mono}>{fmt(country.semiconductorDependence * 100, 0)}%</span></div>
        </section>

        {/* Military */}
        <section style={styles.section}>
          <div style={styles.sectionTitle}>MILITARY INDICES</div>
          <div style={styles.row}><span style={styles.key}>Air</span><span style={styles.mono}>{fmt(country.military.air)}</span></div>
          <div style={styles.row}><span style={styles.key}>Naval</span><span style={styles.mono}>{fmt(country.military.naval)}</span></div>
          <div style={styles.row}><span style={styles.key}>Land</span><span style={styles.mono}>{fmt(country.military.land)}</span></div>
          {country.military.readiness !== undefined && <div style={styles.row}><span style={styles.key}>Readiness</span><span style={styles.mono}>{fmt(country.military.readiness, 0)}%</span></div>}
          {country.military.mobilization !== undefined && <div style={styles.row}><span style={styles.key}>Mobilization</span><span style={styles.mono}>{fmt(country.military.mobilization * 100, 0)}%</span></div>}
          {country.military.defenseExpenditureUsdB !== undefined && <div style={styles.row}><span style={styles.key}>Def. Budget</span><span style={styles.mono}>${fmt(country.military.defenseExpenditureUsdB, 1)} B</span></div>}
        </section>

        {/* Import flows */}
        {imports.length > 0 && (
          <section style={styles.section}>
            <div style={styles.sectionTitle}>KEY IMPORTS</div>
            {imports.map((f, i) => (
              <div key={i} style={styles.row}>
                <span style={styles.key}>{f.exporter} {f.commodity.toUpperCase()}</span>
                <span style={styles.mono}>{fmt(f.allocatedKt)} kt/wk</span>
              </div>
            ))}
          </section>
        )}

        {/* Allies */}
        {topAllies.length > 0 && (
          <section style={styles.section}>
            <div style={styles.sectionTitle}>ALLIES</div>
            {topAllies.map((r) => (
              <div key={r.to} style={styles.row}>
                <span style={styles.key}>{r.to}</span>
                <span style={{ ...styles.mono, color: '#5b8c6a' }}>{fmt(r.score, 0)}</span>
                <span style={{ ...styles.mono, fontSize: 10, color: 'rgba(232,226,208,0.45)', marginLeft: 4 }}>{rungLabels[r.highestRung]}</span>
              </div>
            ))}
          </section>
        )}

        {/* Rivals */}
        {topRivals.length > 0 && (
          <section style={styles.section}>
            <div style={styles.sectionTitle}>RIVALRIES</div>
            {topRivals.map((r) => (
              <div key={r.to} style={styles.row}>
                <span style={styles.key}>{r.to}</span>
                <span style={{ ...styles.mono, color: '#8a2b2b' }}>{fmt(r.score, 0)}</span>
                <span style={{ ...styles.mono, fontSize: 10, color: '#d9a441', marginLeft: 4 }}>{rungLabels[r.currentRung]}</span>
              </div>
            ))}
          </section>
        )}

        {/* Last action */}
        {country.lastAction && (
          <section style={styles.section}>
            <div style={styles.sectionTitle}>LAST DECISION</div>
            <div style={{ fontSize: 11, color: 'rgba(232,226,208,0.7)', lineHeight: 1.5, marginTop: 2 }}>
              <span style={{ color: '#d9a441' }}>{country.lastAction.action.replace(/_/g, ' ').toUpperCase()}</span>
              {country.lastAction.target ? ` → ${country.lastAction.target}` : ''}
              {' — '}{country.lastAction.detail}
            </div>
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
  country: {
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
    padding: '6px 12px 6px',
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
};
