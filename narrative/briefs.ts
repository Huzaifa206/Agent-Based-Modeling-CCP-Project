import type { SimSnapshot, CausalEvent } from '@sim/types';

/** Situation Brief template generator — calm, analytical narrator voice */

const CHOKEPOINT_NAMES: Record<string, string> = {
  strait_of_hormuz: 'the Strait of Hormuz',
  bab_el_mandeb: 'Bab el-Mandeb',
  suez_canal: 'the Suez Canal',
  strait_of_malacca: 'the Strait of Malacca',
  taiwan_strait: 'the Taiwan Strait',
  panama_canal: 'the Panama Canal',
  cape_of_good_hope: 'the Cape of Good Hope route',
  korean_strait: 'the Korea Strait',
};

function cpName(id: string): string {
  return CHOKEPOINT_NAMES[id] ?? id.replace(/_/g, ' ');
}

function formatIndex(label: string, value: number, dec = 1): string {
  return `${label} at ${value.toFixed(dec)}`;
}

export function generateSituationBrief(snapshot: SimSnapshot): string {
  const { markets, chokepoints, relations, globalTradeStress, date } = snapshot;

  const closedCps = Object.values(chokepoints).filter((cp) => cp.status === 'closed');
  const restrictedCps = Object.values(chokepoints).filter((cp) => cp.status === 'restricted' || cp.status === 'harassed');
  const atWar = relations.filter((r) => r.atWar);
  const highTension = relations.filter((r) => r.currentRung >= 4 && !r.atWar);

  const lines: string[] = [`SITUATION BRIEF — ${date}`];

  // Global stress header
  if (globalTradeStress > 70) {
    lines.push(`Global trade stress is ELEVATED at ${globalTradeStress.toFixed(0)}/100. Supply chain disruptions are cascading.`);
  } else if (globalTradeStress > 35) {
    lines.push(`Global trade stress is MODERATE at ${globalTradeStress.toFixed(0)}/100. Commodity markets are adjusting.`);
  } else {
    lines.push(`Global trade stress is LOW at ${globalTradeStress.toFixed(0)}/100. Markets remain broadly stable.`);
  }

  // Chokepoint status
  if (closedCps.length > 0) {
    lines.push(
      `CHOKEPOINT ALERT: ${closedCps.map((cp) => cpName(cp.id)).join(', ')} ${closedCps.length === 1 ? 'is' : 'are'} fully closed to commercial transit. ` +
        `Tanker operators are activating alternative routing. Pipeline bypass capacity is under pressure.`,
    );
  }
  if (restrictedCps.length > 0) {
    lines.push(
      `CAUTION: Transit through ${restrictedCps.map((cp) => cpName(cp.id)).join(', ')} is impaired. ` +
        `War-risk insurance premiums are rising on affected lanes.`,
    );
  }

  // Market summary
  const crudeP = markets.crude.currentPriceUsdPerTon;
  const crudeRef = markets.crude.referencePriceUsdPerTon;
  const crudeChg = ((crudeP - crudeRef) / crudeRef) * 100;
  if (Math.abs(crudeChg) >= 3) {
    lines.push(
      `Crude: ${formatIndex(markets.crude.indexLabel, markets.crude.indexValue, 1)} ` +
        `(${crudeChg >= 0 ? '+' : ''}${crudeChg.toFixed(1)}% vs reference). ` +
        `Demand elasticity −0.07 implies a ${(crudeChg / 0.07 * 0.07).toFixed(1)}% demand adjustment.`,
    );
  }
  const lngP = markets.lng.currentPriceUsdPerTon;
  const lngRef = markets.lng.referencePriceUsdPerTon;
  const lngChg = ((lngP - lngRef) / lngRef) * 100;
  if (Math.abs(lngChg) >= 3) {
    lines.push(
      `LNG: ${formatIndex(markets.lng.indexLabel, markets.lng.indexValue, 2)} (${lngChg >= 0 ? '+' : ''}${lngChg.toFixed(1)}% vs reference). ` +
        `Long-term contracts provide partial buffer; spot-exposed buyers face significant cost pressure.`,
    );
  }
  const grainP = markets.grain.currentPriceUsdPerTon;
  const grainRef = markets.grain.referencePriceUsdPerTon;
  const grainChg = ((grainP - grainRef) / grainRef) * 100;
  if (Math.abs(grainChg) >= 4) {
    lines.push(
      `Grain: ${formatIndex(markets.grain.indexLabel, markets.grain.indexValue, 0)} (${grainChg >= 0 ? '+' : ''}${grainChg.toFixed(1)}% vs reference). ` +
        `Net food-importing nations face elevated domestic price pressure.`,
    );
  }

  // Conflict and tension
  if (atWar.length > 0) {
    const pairs = [...new Set(atWar.map((r) => [r.from, r.to].sort().join('/')))];
    lines.push(`CONFLICT: Active hostilities between ${pairs.slice(0, 3).join('; ')}. Supply disruptions and blockade risks are elevated.`);
  }
  if (highTension.length > 0) {
    const examples = highTension.slice(0, 3).map((r) => `${r.from}↔${r.to}`);
    lines.push(`ELEVATED TENSION: Naval assets deployed in ${examples.join(', ')} dyads.`);
  }

  return lines.join('\n\n');
}

export function summarizeRecentEvents(events: readonly CausalEvent[], count = 5): string {
  const recent = [...events].reverse().slice(0, count);
  if (recent.length === 0) return 'No significant events recorded.';
  return recent.map((e) => `[T+${e.tick}] ${e.summary}`).join('\n');
}
