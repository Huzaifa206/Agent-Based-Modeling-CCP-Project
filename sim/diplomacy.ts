import type {
  DiplomaticMessage,
  DiplomaticMessageType,
  DyadRelation,
  GeopoliticalState,
} from '@sim/types';

/**
 * Classifies a directed bilateral relationship into one of the 9 canonical
 * geopolitical states based on modeled escalation, sanctions, war, and trust.
 */
export function classifyGeopoliticalState(rel: DyadRelation): GeopoliticalState {
  if (rel.atWar) {
    return rel.allianceStrength > 0.3 || rel.grievance > 75 ? 'ALLIANCE_WAR' : 'LIMITED_CONFLICT';
  }
  if (rel.currentRung >= 6) return 'LIMITED_CONFLICT';
  if (rel.currentRung === 5) return 'BLOCKADE_STANDOFF';
  if (rel.currentRung === 4) return 'MOBILIZATION_DETERRENCE';
  if (rel.sanctionLevel >= 0.35 || rel.currentRung === 2) return 'SANCTIONS_EMBARGO';
  if (rel.highestRung >= 6 && rel.currentRung <= 1 && rel.grievance < 25) return 'RECONSTRUCTION';
  if (rel.highestRung >= 5 && rel.currentRung <= 2) return 'CEASEFIRE';
  if (rel.tariffRate >= 0.12 || rel.currentRung === 3 || rel.score < -10) return 'TRADE_FRICTION';
  return 'PEACE';
}

export function createDiplomaticMessage(params: {
  tick: number;
  from: string;
  to: string;
  type: DiplomaticMessageType;
  payload: string;
  priority?: DiplomaticMessage['priority'];
  status?: DiplomaticMessage['status'];
}): DiplomaticMessage {
  return {
    id: `msg-${params.tick}-${params.from}-${params.to}-${params.type}`,
    tick: params.tick,
    from: params.from,
    to: params.to,
    type: params.type,
    payload: params.payload,
    priority: params.priority ?? 'normal',
    status: params.status ?? 'sent',
  };
}
