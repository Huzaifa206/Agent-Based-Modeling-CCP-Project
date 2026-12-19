import type { SimConfig } from './config';
import type { SeededRNG } from './rng';
import { applyGrievance, relationKey, updateEscalationRung } from './relations';
import type {
  ActionRecord,
  ActionType,
  CausalEvent,
  ChokepointState,
  CommodityId,
  CountryState,
  DyadRelation,
} from './types';

interface CandidateDecision {
  action: ActionType;
  target: string | null;
  utility: number;
  detail: string;
}

function militaryStrength(c: CountryState): number {
  return (c.military.air + c.military.naval + c.military.land) / 3;
}

/**
 * Evaluates candidate actions for a country agent using archetype weights and
 * selects one via softmax choice rule with seeded RNG noise.
 */
export function chooseAndApplyCountryDecision(params: {
  actor: CountryState;
  countries: Record<string, CountryState>;
  relations: Map<string, DyadRelation>;
  chokepoints: Record<string, ChokepointState>;
  config: SimConfig;
  tick: number;
  rng: SeededRNG;
  recentEvents: CausalEvent[];
}): { actionRecord: ActionRecord; stockpileRelease: Partial<Record<CommodityId, number>> } {
  const { actor, countries, relations, chokepoints, config, tick, rng, recentEvents } = params;
  const weights = config.archetypeWeights[actor.archetype];
  const noiseStd = config.decisions.noiseStdDev.value;
  const temp = config.decisions.softmaxTemperature.value;
  const stockpileRelease: Partial<Record<CommodityId, number>> = {};

  // Assess actor stress & lowest stockpile cover
  let minCoverDays = Infinity;
  let criticalCommodity: CommodityId = 'crude';
  let totalUnmet = 0;
  for (const c of ['crude', 'lng', 'grain'] as const) {
    if (actor.daysOfCover[c] < minCoverDays) {
      minCoverDays = actor.daysOfCover[c];
      criticalCommodity = c;
    }
    totalUnmet += actor.unmetDemandWeekly[c];
  }

  // Find most salient rival / hostile target and most salient ally/mediation pair
  let topRival: DyadRelation | null = null;
  let topPartner: DyadRelation | null = null;
  const allIsos = Object.keys(countries).sort();

  for (const otherIso of allIsos) {
    if (otherIso === actor.iso3) continue;
    const rel = relations.get(relationKey(actor.iso3, otherIso));
    if (!rel) continue;
    if (!topRival || rel.score - rel.grievance < topRival.score - topRival.grievance) {
      topRival = rel;
    }
    if (!topPartner || rel.score > topPartner.score) {
      topPartner = rel;
    }
  }

  // Check if any chokepoint impacting actor's trade or controlled by actor is disrupted
  const disruptedCps = Object.values(chokepoints).filter((cp) => cp.status !== 'open');
  const actorControlCp = actor.controls.length > 0 ? chokepoints[actor.controls[0]!.chokepointId] : undefined;

  const candidates: CandidateDecision[] = [];
  const addCandidate = (
    action: ActionType,
    target: string | null,
    secGain: number,
    econGain: number,
    econLoss: number,
    stabEffect: number,
    allianceOblig: number,
    detail: string,
  ) => {
    const noise = rng.nextGaussian() * noiseStd;
    const u =
      weights.wSecurity * secGain +
      weights.wEcon * econGain -
      weights.wCost * econLoss +
      weights.wStab * stabEffect +
      weights.wAlliance * allianceOblig +
      noise;
    candidates.push({ action, target, utility: u, detail });
  };

  // 1. Always available: Hold
  addCandidate('hold', null, 0, 0.25, 0, 0.2, 0, 'Maintains current posture.');

  // 2. Release stockpile if days of cover under stress or unmet demand exists
  if (totalUnmet > 5 || (minCoverDays < 65 && actor.stockpiles[criticalCommodity] > 500)) {
    const urgency = totalUnmet > 5 ? 1.8 : 0.7;
    addCandidate(
      'release_stockpile',
      null,
      0.2,
      1.1 * urgency,
      0.15,
      1.4 * urgency,
      0,
      `Releases strategic ${criticalCommodity} reserves to cushion domestic supply.`,
    );
  }

  // 3. Build stockpile when cover is below target (90 days) and no unmet deficit
  if (minCoverDays < config.decisions.stockpileTargetCoverDays.value && totalUnmet < 1) {
    addCandidate(
      'build_stockpile',
      null,
      0.6,
      0.2,
      0.35,
      0.3,
      0,
      `Increases strategic ${criticalCommodity} reserve purchases.`,
    );
  }

  // 4. Reroute trade if chokepoint disruption affects actor
  if (disruptedCps.length > 0 && (actor.chokepointExposure > 0.1 || totalUnmet > 0)) {
    addCandidate(
      'reroute_trade',
      disruptedCps[0]!.id,
      0.3,
      1.3,
      0.4,
      0.8,
      0.1,
      `Diversifies suppliers and shifts cargo away from ${disruptedCps[0]!.name}.`,
    );
  }

  // 5. Diplomatic / Escalation options against top rival or disruptor
  if (topRival) {
    const targetCountry = countries[topRival.to]!;
    const relRatio = militaryStrength(actor) / Math.max(10, militaryStrength(targetCountry));
    const hostilityFactor = Math.max(0, -topRival.score) / 100;
    const grievanceFactor = topRival.grievance / 100;

    // Rhetoric escalation
    if (topRival.score < 10) {
      addCandidate(
        'rhetoric_escalate',
        topRival.to,
        0.35 + hostilityFactor * 0.4,
        0,
        0.1,
        0.15,
        0,
        `Issues formal diplomatic warning toward ${topRival.to}.`,
      );
    }

    // Sanction
    if (topRival.score < -15 && topRival.sanctionLevel < 0.85) {
      addCandidate(
        'sanction',
        topRival.to,
        0.6 + grievanceFactor * 0.6,
        0,
        0.45 + actor.tradeDependencyIndex * 0.4,
        0.1,
        0.3,
        `Tightens targeted sanctions on ${topRival.to}.`,
      );
    }

    // Tariff up
    if (topRival.score < 0 && topRival.tariffRate < 0.4) {
      addCandidate(
        'tariff_up',
        topRival.to,
        0.25,
        0.2,
        0.35,
        0.15,
        0,
        `Raises import tariffs against ${topRival.to}.`,
      );
    }

    // Deploy naval/air assets when chokepoint disrupted or high tension
    if (disruptedCps.length > 0 || hostilityFactor > 0.45) {
      addCandidate(
        'deploy_assets',
        topRival.to,
        0.75 * Math.min(1.5, relRatio),
        0,
        0.45,
        0.1,
        0.5,
        `Deploys naval escort and maritime patrol assets.`,
      );
    }

    // Limited strike (only at high grievance & high military readiness)
    if (topRival.grievance > 55 && relRatio > 0.85 && topRival.currentRung >= 4) {
      addCandidate(
        'strike',
        topRival.to,
        0.9 * relRatio,
        0,
        1.4,
        -0.4,
        0.2,
        `Conducts limited kinetic strike against ${topRival.to} maritime targets.`,
      );
    }

    // Ceasefire if at war or high rung
    if (topRival.currentRung >= 6) {
      addCandidate(
        'ceasefire',
        topRival.to,
        0.4,
        0.9,
        0.2,
        0.9,
        0.3,
        `Proposes ceasefire and de-escalation talks with ${topRival.to}.`,
      );
    }
  }

  // 6. Chokepoint disruption if actor controls a chokepoint and has high grievance
  if (actorControlCp && actorControlCp.status === 'open') {
    const rivalTension = topRival ? Math.max(0, -topRival.score) / 100 : 0;
    if (rivalTension > 0.45) {
      addCandidate(
        'disrupt_chokepoint',
        actorControlCp.id,
        0.85 * rivalTension,
        0,
        0.95,
        -0.1,
        0,
        `Harasses commercial shipping in ${actorControlCp.name}.`,
      );
    }
  }

  // 7. Sign FTA or lift tariff with friendly partner
  if (topPartner && topPartner.score > 45 && !topPartner.fta) {
    addCandidate(
      'sign_fta',
      topPartner.to,
      0.15,
      1.05,
      0.1,
      0.4,
      0.4,
      `Signs bilateral trade facilitation agreement with ${topPartner.to}.`,
    );
  }

  // 8. Mediate if another dyad is in conflict/disruption and actor is neutral/dove/status-quo
  if (disruptedCps.length > 0 && topRival && topRival.currentRung >= 2) {
    addCandidate(
      'mediate',
      topRival.to,
      0.45,
      0.75,
      0.1,
      0.55,
      0.3,
      `Launches diplomatic mediation initiative with ${topRival.to}.`,
    );
  }

  // Softmax selection
  const utilities = candidates.map((c) => c.utility);
  const chosenIdx = rng.sampleSoftmax(utilities, temp);
  const chosen = candidates[Math.max(0, chosenIdx)]!;

  // Apply chosen action effects
  const latestCausalIds = recentEvents.slice(-3).map((e) => e.id);

  switch (chosen.action) {
    case 'release_stockpile': {
      const maxFrac = config.decisions.stockpileMaxWeeklyReleaseFrac.value;
      const amt = Math.min(
        actor.stockpiles[criticalCommodity] * maxFrac,
        Math.max(actor.unmetDemandWeekly[criticalCommodity], actor.baselineDemandWeekly[criticalCommodity] * 0.15),
      );
      if (amt > 0) {
        actor.stockpiles[criticalCommodity] -= amt;
        stockpileRelease[criticalCommodity] = amt;
        recentEvents.push({
          id: `ev-${tick}-relstock-${actor.iso3}`,
          tick,
          category: 'stockpile',
          actor: actor.iso3,
          commodity: criticalCommodity,
          summary: `${actor.name} releases ${Math.round(amt)} kt of ${criticalCommodity} from strategic reserves.`,
          metrics: { releasedKt: Math.round(amt), remainingKt: Math.round(actor.stockpiles[criticalCommodity]) },
          causedByIds: latestCausalIds,
        });
      }
      break;
    }
    case 'build_stockpile': {
      const capSpace = Math.max(0, actor.stockpileCapacity[criticalCommodity] - actor.stockpiles[criticalCommodity]);
      const add = Math.min(capSpace, actor.baselineDemandWeekly[criticalCommodity] * 0.05);
      actor.stockpiles[criticalCommodity] += add;
      break;
    }
    case 'rhetoric_escalate': {
      if (chosen.target) {
        const rel = relations.get(relationKey(actor.iso3, chosen.target));
        const rev = relations.get(relationKey(chosen.target, actor.iso3));
        if (rel) {
          applyGrievance(rel, 3, true);
          updateEscalationRung(rel, Math.max(rel.currentRung, 1) as 1, tick, recentEvents, latestCausalIds);
        }
        if (rev) applyGrievance(rev, 2, true);
        recentEvents.push({
          id: `ev-${tick}-rhet-${actor.iso3}-${chosen.target}`,
          tick,
          category: 'diplomacy',
          actor: actor.iso3,
          target: chosen.target,
          summary: `${actor.name} escalates diplomatic rhetoric against ${chosen.target}.`,
          metrics: {},
          causedByIds: latestCausalIds,
        });
      }
      break;
    }
    case 'sanction': {
      if (chosen.target) {
        const rel = relations.get(relationKey(actor.iso3, chosen.target));
        const rev = relations.get(relationKey(chosen.target, actor.iso3));
        if (rel) {
          rel.sanctionLevel = Math.min(1, rel.sanctionLevel + 0.25);
          applyGrievance(rel, 8, false);
          updateEscalationRung(rel, Math.max(rel.currentRung, 2) as 2, tick, recentEvents, latestCausalIds);
        }
        if (rev) applyGrievance(rev, 10, false);
        recentEvents.push({
          id: `ev-${tick}-sanc-${actor.iso3}-${chosen.target}`,
          tick,
          category: 'diplomacy',
          actor: actor.iso3,
          target: chosen.target,
          summary: `${actor.name} imposes new trade/financial sanctions on ${chosen.target}.`,
          metrics: { sanctionLevel: Math.round((rel?.sanctionLevel ?? 0) * 100) / 100 },
          causedByIds: latestCausalIds,
        });
      }
      break;
    }
    case 'tariff_up': {
      if (chosen.target) {
        const rel = relations.get(relationKey(actor.iso3, chosen.target));
        const rev = relations.get(relationKey(chosen.target, actor.iso3));
        if (rel) {
          rel.tariffRate = Math.min(0.6, rel.tariffRate + 0.08);
          applyGrievance(rel, 4, true);
          updateEscalationRung(rel, Math.max(rel.currentRung, 3) as 3, tick, recentEvents, latestCausalIds);
        }
        if (rev) applyGrievance(rev, 5, true);
        recentEvents.push({
          id: `ev-${tick}-tar-${actor.iso3}-${chosen.target}`,
          tick,
          category: 'trade',
          actor: actor.iso3,
          target: chosen.target,
          summary: `${actor.name} raises import tariffs on ${chosen.target}.`,
          metrics: { tariffRate: Math.round((rel?.tariffRate ?? 0) * 100) },
          causedByIds: latestCausalIds,
        });
      }
      break;
    }
    case 'sign_fta': {
      if (chosen.target) {
        const rel = relations.get(relationKey(actor.iso3, chosen.target));
        const rev = relations.get(relationKey(chosen.target, actor.iso3));
        if (rel) {
          rel.fta = true;
          rel.tariffRate = Math.min(rel.tariffRate, 0.01);
          rel.score = Math.min(100, rel.score + 5);
        }
        if (rev) {
          rev.fta = true;
          rev.tariffRate = Math.min(rev.tariffRate, 0.01);
          rev.score = Math.min(100, rev.score + 5);
        }
        recentEvents.push({
          id: `ev-${tick}-fta-${actor.iso3}-${chosen.target}`,
          tick,
          category: 'trade',
          actor: actor.iso3,
          target: chosen.target,
          summary: `${actor.name} and ${chosen.target} sign a trade facilitation pact.`,
          metrics: {},
          causedByIds: latestCausalIds,
        });
      }
      break;
    }
    case 'deploy_assets': {
      if (chosen.target) {
        const rel = relations.get(relationKey(actor.iso3, chosen.target));
        if (rel) {
          updateEscalationRung(rel, Math.max(rel.currentRung, 4) as 4, tick, recentEvents, latestCausalIds);
        }
        recentEvents.push({
          id: `ev-${tick}-dep-${actor.iso3}-${chosen.target}`,
          tick,
          category: 'diplomacy',
          actor: actor.iso3,
          target: chosen.target,
          summary: `${actor.name} deploys naval escort assets in response to maritime risk.`,
          metrics: {},
          causedByIds: latestCausalIds,
        });
      }
      break;
    }
    case 'disrupt_chokepoint': {
      if (chosen.target && chokepoints[chosen.target]) {
        const cp = chokepoints[chosen.target]!;
        cp.status = 'harassed';
        cp.capacityFraction = Math.min(cp.capacityFraction, 0.65);
        cp.riskIndex = Math.min(1, cp.riskIndex + 0.35);
        cp.incidentCount += 1;
        recentEvents.push({
          id: `ev-${tick}-cp-${actor.iso3}-${cp.id}`,
          tick,
          category: 'chokepoint',
          actor: actor.iso3,
          chokepointId: cp.id,
          summary: `${actor.name} disrupts transit through ${cp.name}.`,
          metrics: { capacityFraction: cp.capacityFraction },
          causedByIds: latestCausalIds,
        });
      }
      break;
    }
    case 'strike': {
      if (chosen.target) {
        const rel = relations.get(relationKey(actor.iso3, chosen.target));
        const rev = relations.get(relationKey(chosen.target, actor.iso3));
        if (rel) {
          applyGrievance(rel, 18, false);
          updateEscalationRung(rel, Math.max(rel.currentRung, 6) as 6, tick, recentEvents, latestCausalIds);
        }
        if (rev) {
          applyGrievance(rev, 24, false);
          updateEscalationRung(rev, Math.max(rev.currentRung, 6) as 6, tick, recentEvents, latestCausalIds);
        }
      }
      break;
    }
    case 'mediate': {
      if (chosen.target) {
        const rel = relations.get(relationKey(actor.iso3, chosen.target));
        if (rel) {
          const prob = config.relations.mediationSuccessBaseProb.value * (0.5 + rel.trust);
          if (rng.nextFloat() < prob) {
            rel.score = Math.min(100, rel.score + 6);
            rel.grievance = Math.max(0, rel.grievance - 8);
            recentEvents.push({
              id: `ev-${tick}-med-${actor.iso3}-${chosen.target}`,
              tick,
              category: 'diplomacy',
              actor: actor.iso3,
              target: chosen.target,
              summary: `${actor.name} brokers partial tension reduction with ${chosen.target}.`,
              metrics: { relationScore: Math.round(rel.score * 10) / 10 },
              causedByIds: latestCausalIds,
            });
          }
        }
      }
      break;
    }
    case 'ceasefire': {
      if (chosen.target) {
        const rel = relations.get(relationKey(actor.iso3, chosen.target));
        const rev = relations.get(relationKey(chosen.target, actor.iso3));
        if (rel) updateEscalationRung(rel, 3, tick, recentEvents, latestCausalIds);
        if (rev) updateEscalationRung(rev, 3, tick, recentEvents, latestCausalIds);
      }
      break;
    }
    case 'reroute_trade': {
      recentEvents.push({
        id: `ev-${tick}-reroute-${actor.iso3}`,
        tick,
        category: 'trade',
        actor: actor.iso3,
        summary: `${actor.name} activates emergency supplier diversification and route diversion.`,
        metrics: {},
        causedByIds: latestCausalIds,
      });
      break;
    }
    default:
      break;
  }

  const actionRecord: ActionRecord = {
    tick,
    actor: actor.iso3,
    target: chosen.target,
    action: chosen.action,
    utility: Math.round(chosen.utility * 100) / 100,
    detail: chosen.detail,
  };
  actor.lastAction = actionRecord;

  return { actionRecord, stockpileRelease };
}
