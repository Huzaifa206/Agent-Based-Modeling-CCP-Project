import type { CausalEvent } from './types';

export interface CausalChainNode {
  event: CausalEvent;
  depth: number;
}

/**
 * Reconstructs the causal ancestry DAG (topologically ordered oldest -> newest)
 * leading to a target event ID.
 */
export function traceCausalChain(
  events: readonly CausalEvent[],
  targetEventId: string,
  maxDepth = 10,
): CausalChainNode[] {
  const byId = new Map<string, CausalEvent>();
  for (const ev of events) {
    byId.set(ev.id, ev);
  }

  const target = byId.get(targetEventId);
  if (!target) return [];

  const visited = new Set<string>();
  const collected: CausalChainNode[] = [];

  const visit = (ev: CausalEvent, depth: number) => {
    if (visited.has(ev.id) || depth > maxDepth) return;
    visited.add(ev.id);
    for (const parentId of ev.causedByIds) {
      const parent = byId.get(parentId);
      if (parent) {
        visit(parent, depth + 1);
      }
    }
    collected.push({ event: ev, depth });
  };

  visit(target, 0);
  collected.sort((a, b) => a.event.tick - b.event.tick || b.depth - a.depth);
  return collected;
}

/**
 * Formats a causal chain as an intelligence-briefing breadcrumb string.
 */
export function formatCausalPath(chain: readonly CausalChainNode[]): string {
  return chain.map((n) => `[T${n.event.tick}] ${n.event.summary}`).join(' -> ');
}
