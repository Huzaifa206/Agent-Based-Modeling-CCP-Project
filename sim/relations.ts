import type { SimConfig } from './config';
import type { SeededRNG } from './rng';
import type { CausalEvent, CountryState, DyadRelation, EscalationRung } from './types';

export function relationKey(from: string, to: string): string {
  return `${from}->${to}`;
}

export function applyGrievance(
  rel: DyadRelation,
  amount: number,
  isRepeated: boolean,
): void {
  if (isRepeated) {
    rel.repeatedGrievance = Math.min(100, rel.repeatedGrievance + amount);
  } else {
    rel.singleIncidentGrievance = Math.min(100, rel.singleIncidentGrievance + amount);
  }
  rel.grievance = Math.min(100, rel.singleIncidentGrievance + rel.repeatedGrievance);
  rel.score = Math.max(-100, Math.min(100, rel.score - amount * 0.8));
  rel.trust = Math.max(0, Math.min(1, rel.trust - amount * 0.008));
}

export function updateEscalationRung(
  rel: DyadRelation,
  newRung: EscalationRung,
  tick: number,
  events: CausalEvent[],
  causedByIds: string[],
): void {
  if (newRung > rel.currentRung) {
    const prev = rel.currentRung;
    rel.currentRung = newRung;
    if (newRung > rel.highestRung) {
      rel.highestRung = newRung;
    }
    if (newRung >= 7) {
      rel.atWar = true;
    }
    events.push({
      id: `ev-${tick}-rung-${rel.from}-${rel.to}-${newRung}`,
      tick,
      category: newRung >= 6 ? 'conflict' : 'diplomacy',
      actor: rel.from,
      target: rel.to,
      summary: `${rel.from}→${rel.to} escalated from rung ${prev} to rung ${newRung}.`,
      metrics: { previousRung: prev, newRung, relationScore: Math.round(rel.score * 10) / 10 },
      causedByIds,
    });
  } else if (newRung < rel.currentRung) {
    rel.currentRung = newRung;
    if (newRung < 7) {
      rel.atWar = false;
    }
  }
}

export function stepRelations(
  relations: Map<string, DyadRelation>,
  countries: Record<string, CountryState>,
  config: SimConfig,
  tick: number,
  rng: SeededRNG,
  events: CausalEvent[],
): void {
  const driftRate = config.relations.baselineDriftRate.value;
  const singleDecay = config.relations.singleIncidentGrievanceDecay.value;
  const repeatedDecay = config.relations.repeatedGrievanceDecay.value;
  const allianceThresh = config.relations.allianceActivationThreshold.value;

  // Deterministic iteration order
  const keys = Array.from(relations.keys()).sort();

  for (const k of keys) {
    const rel = relations.get(k)!;

    // 1. Asymmetric grievance decay
    rel.singleIncidentGrievance *= 1 - singleDecay;
    rel.repeatedGrievance *= 1 - repeatedDecay;
    if (rel.singleIncidentGrievance < 0.05) rel.singleIncidentGrievance = 0;
    if (rel.repeatedGrievance < 0.05) rel.repeatedGrievance = 0;
    rel.grievance = Math.min(100, rel.singleIncidentGrievance + rel.repeatedGrievance);

    // 2. Baseline drift (suppressed when at war or high grievance)
    if (!rel.atWar) {
      const effectiveBaseline = rel.baseline - rel.grievance * 0.35;
      rel.score += (effectiveBaseline - rel.score) * driftRate;
      rel.score = Math.max(-100, Math.min(100, rel.score));
    }

    // 3. Trust slowly recovers toward normalized relation score when not sanctioned/at war
    const targetTrust = Math.max(0.02, Math.min(0.98, (rel.score + 100) / 200));
    rel.trust += (targetTrust - rel.trust) * 0.04;
  }

  // 4. Conditional alliance activation: if A and B are at war, allies of B with allianceStrength >= threshold worsen against A
  for (const k of keys) {
    const rel = relations.get(k)!;
    if (!rel.atWar) continue;
    const aggressor = rel.from;
    const defender = rel.to;

    for (const thirdIso of Object.keys(countries).sort()) {
      if (thirdIso === aggressor || thirdIso === defender) continue;
      const allyRel = relations.get(relationKey(thirdIso, defender));
      if (!allyRel || allyRel.allianceStrength < allianceThresh) continue;

      const thirdToAgg = relations.get(relationKey(thirdIso, aggressor));
      if (thirdToAgg && thirdToAgg.currentRung < 2) {
        applyGrievance(thirdToAgg, 8 * allyRel.allianceStrength, false);
        thirdToAgg.sanctionLevel = Math.min(1, Math.max(thirdToAgg.sanctionLevel, 0.45));
        updateEscalationRung(thirdToAgg, 2, tick, events, []);
        // Small stochastic chance of direct naval deployment support
        if (rng.nextFloat() < 0.15 * allyRel.allianceStrength) {
          updateEscalationRung(thirdToAgg, 4, tick, events, []);
        }
      }
    }
  }
}
