import React from 'react';
import type { SimSnapshot } from '@sim/types';

interface DyadNetworkProps {
  snapshot: SimSnapshot | null;
  selectedCountry: string | null;
  onSelectCountry: (iso3: string) => void;
}

const RUNG_NAMES = ['', 'RHET', 'SANC', 'TAR', 'NAV', 'CHOK', 'STRK', 'WAR'];

export const DyadNetwork: React.FC<DyadNetworkProps> = ({
  snapshot,
  selectedCountry,
  onSelectCountry,
}) => {
  if (!snapshot) return null;

  const isos = Object.keys(snapshot.countries).sort();
  const N = isos.length;
  const W = 680;
  const H = 500;
  const cx = W / 2;
  const cy = H / 2;
  const R = 185;

  const pos = new Map<string, { x: number; y: number }>();
  isos.forEach((iso, idx) => {
    const ang = (idx / Math.max(1, N)) * Math.PI * 2 - Math.PI / 2;
    pos.set(iso, { x: cx + Math.cos(ang) * R, y: cy + Math.sin(ang) * R });
  });

  // Aggregate undirected pairs for clean visual edges
  const seenPairs = new Set<string>();
  const edges: Array<{
    a: string;
    b: string;
    minScore: number;
    maxRung: number;
    atWar: boolean;
    maxSanction: number;
    alliance: number;
  }> = [];

  const relLookup = new Map(snapshot.relations.map((r) => [`${r.from}->${r.to}`, r]));

  for (const r of snapshot.relations) {
    const pairKey = [r.from, r.to].sort().join('--');
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);

    const rev = relLookup.get(`${r.to}->${r.from}`);
    const minScore = Math.min(r.score, rev?.score ?? r.score);
    const maxRung = Math.max(r.currentRung, rev?.currentRung ?? 0);
    const atWar = r.atWar || Boolean(rev?.atWar);
    const maxSanction = Math.max(r.sanctionLevel, rev?.sanctionLevel ?? 0);
    const alliance = Math.max(r.allianceStrength, rev?.allianceStrength ?? 0);

    // Filter out weak neutral pairs unless a country is selected
    const involvesSelected = selectedCountry && (r.from === selectedCountry || r.to === selectedCountry);
    if (!involvesSelected && !atWar && maxRung === 0 && maxSanction < 0.2 && alliance < 0.35 && minScore > -20) {
      continue;
    }

    edges.push({ a: r.from, b: r.to, minScore, maxRung, atWar, maxSanction, alliance });
  }

  return (
    <div style={styles.root} data-testid="dyad-network">
      <div style={styles.header}>
        <span style={styles.title}>DYADIC RELATIONS &amp; ESCALATION NETWORK</span>
        <div style={styles.legend}>
          <span style={{ color: '#5b8c6a' }}>■ ALLIANCE</span>
          <span style={{ color: '#d9a441' }}>■ SANCTION / WATCH</span>
          <span style={{ color: '#8a2b2b' }}>■ RIVALRY / CONFLICT</span>
        </div>
      </div>

      <div style={styles.canvas}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: '100%', maxHeight: 520 }}>
          {edges.map((e, i) => {
            const pA = pos.get(e.a);
            const pB = pos.get(e.b);
            if (!pA || !pB) return null;
            const color = e.atWar || e.minScore < -35
              ? '#8a2b2b'
              : e.maxSanction > 0.2 || e.maxRung >= 2
                ? '#d9a441'
                : e.alliance >= 0.35 || e.minScore > 30
                  ? '#5b8c6a'
                  : '#4a525c';
            const mx = (pA.x + pB.x) / 2;
            const my = (pA.y + pB.y) / 2;
            return (
              <g key={i}>
                <line
                  x1={pA.x}
                  y1={pA.y}
                  x2={pB.x}
                  y2={pB.y}
                  stroke={color}
                  strokeWidth={e.atWar ? 2.4 : e.alliance > 0.5 ? 2.0 : 1.2}
                  strokeOpacity={0.78}
                  strokeDasharray={e.maxSanction > 0.2 && !e.atWar ? '4 3' : undefined}
                >
                  <title>{`${e.a} ↔ ${e.b}: score ${e.minScore.toFixed(0)}, rung ${e.maxRung}`}</title>
                </line>
                {e.maxRung > 0 && (
                  <g transform={`translate(${mx}, ${my})`}>
                    <rect x={-14} y={-7} width={28} height={14} fill="#1b2026" stroke={color} strokeWidth={0.8} />
                    <text y={3} textAnchor="middle" fill={color} fontSize="8" fontFamily="IBM Plex Mono">
                      {RUNG_NAMES[e.maxRung]}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {isos.map((iso) => {
            const p = pos.get(iso)!;
            const c = snapshot.countries[iso]!;
            const isSel = iso === selectedCountry;
            const atWar = snapshot.relations.some((r) => (r.from === iso || r.to === iso) && r.atWar);
            return (
              <g
                key={iso}
                transform={`translate(${p.x}, ${p.y})`}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectCountry(iso)}
              >
                <circle
                  r={isSel ? 22 : 18}
                  fill={isSel ? '#2f6f73' : '#1b2026'}
                  stroke={atWar ? '#8a2b2b' : isSel ? '#e8e2d0' : '#c9c0a4'}
                  strokeWidth={isSel ? 2 : 1.2}
                />
                <text y={4} textAnchor="middle" fill="#e8e2d0" fontSize="11" fontWeight="600" fontFamily="IBM Plex Mono">
                  {iso}
                </text>
                <text y={30} textAnchor="middle" fill="rgba(232,226,208,0.55)" fontSize="8" fontFamily="IBM Plex Mono">
                  STAB {Math.round(c.stability)}
                </text>
              </g>
            );
          })}
        </svg>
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
  legend: {
    display: 'flex',
    gap: 14,
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    letterSpacing: '0.06em',
  },
  canvas: {
    flex: 1,
    padding: 16,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
};
