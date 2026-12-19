import type {
  CausalEvent,
  ChokepointState,
  CountryState,
  EnvironmentalEvent,
} from '@sim/types';

/**
 * Applies active environmental and climate shocks (drought, flooding, extreme weather,
 * water shortages, infrastructure disruptions) to countries and chokepoints.
 * Stores reversible production factors so shocks recover naturally once expired.
 */
export function stepEnvironmentalSystem(params: {
  tick: number;
  events: EnvironmentalEvent[];
  countries: Record<string, CountryState>;
  chokepoints: Record<string, ChokepointState>;
  baselineGrainProduction: Record<string, number>;
  tickEvents: CausalEvent[];
}): void {
  const { tick, events, countries, chokepoints, baselineGrainProduction, tickEvents } = params;

  // Reset agricultural output toward baseline before applying active shocks
  const grainMult: Record<string, number> = {};
  for (const iso of Object.keys(countries)) {
    grainMult[iso] = 1.0;
  }

  for (const ev of events) {
    const endTick = ev.startTick + ev.durationTicks;
    const shouldBeActive = tick >= ev.startTick && tick < endTick;

    if (shouldBeActive && !ev.active) {
      ev.active = true;
      tickEvents.push({
        id: `ev-${tick}-env-start-${ev.id}`,
        tick,
        category: 'environment',
        actor: countries[ev.targetId] ? ev.targetId : undefined,
        chokepointId: chokepoints[ev.targetId] ? ev.targetId : undefined,
        summary: `Environmental event active: ${ev.type.replace(/_/g, ' ').toUpperCase()} affecting ${ev.targetId} (severity ${Math.round(ev.severity * 100)}%). ${ev.description}`,
        metrics: { type: ev.type, severity: ev.severity, durationTicks: ev.durationTicks },
        causedByIds: [],
        isIntervention: ev.isManualIntervention,
      });
    } else if (!shouldBeActive && ev.active) {
      ev.active = false;
      // Restore chokepoint capacity if environmental event disrupted it
      const cp = chokepoints[ev.targetId];
      if (cp && ev.type === 'extreme_weather' && cp.status === 'harassed') {
        cp.status = 'open';
        cp.capacityFraction = 1;
        cp.riskIndex = Math.max(0.03, cp.riskIndex * 0.4);
      }
    }

    if (!ev.active) continue;

    const country = countries[ev.targetId];
    if (country) {
      if (ev.type === 'drought' || ev.type === 'water_shortage') {
        grainMult[ev.targetId] = Math.min(grainMult[ev.targetId] ?? 1, Math.max(0.25, 1 - ev.severity * 0.55));
        country.stability = Math.max(10, country.stability - ev.severity * 0.25);
      } else if (ev.type === 'flooding' || ev.type === 'extreme_weather') {
        grainMult[ev.targetId] = Math.min(grainMult[ev.targetId] ?? 1, Math.max(0.4, 1 - ev.severity * 0.4));
        if (country.industrialCapacity !== undefined) {
          country.industrialCapacity = Math.max(0.3, country.industrialCapacity - ev.severity * 0.04);
        }
      } else if (ev.type === 'infrastructure_disruption') {
        if (country.industrialCapacity !== undefined) {
          country.industrialCapacity = Math.max(0.25, country.industrialCapacity - ev.severity * 0.08);
        }
        country.currencyPressure = Math.min(1, country.currencyPressure + ev.severity * 0.02);
      }
    }

    const cp = chokepoints[ev.targetId];
    if (cp && (ev.type === 'extreme_weather' || ev.type === 'infrastructure_disruption' || ev.type === 'drought')) {
      cp.capacityFraction = Math.min(cp.capacityFraction, Math.max(0.35, 1 - ev.severity * 0.5));
      cp.riskIndex = Math.max(cp.riskIndex, ev.severity * 0.45);
      if (cp.status === 'open') cp.status = 'harassed';
    }
  }

  for (const [iso, country] of Object.entries(countries)) {
    const baseGrain = baselineGrainProduction[iso] ?? country.productionWeekly.grain;
    const targetGrain = baseGrain * (grainMult[iso] ?? 1);
    country.productionWeekly.grain += (targetGrain - country.productionWeekly.grain) * 0.4;
  }
}
