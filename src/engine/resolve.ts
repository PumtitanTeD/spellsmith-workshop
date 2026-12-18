import {
  findMaterialReaction,
  findStatusReactions,
  TARGET_BY_ID,
} from '../data/targets';
import type { SpellSuccess, TargetId, TargetStatus } from './types';

export interface ReactionNote {
  readonly labelTH: string;
  readonly noteTH: string;
}

export interface TargetResolution {
  /** Full status list after the hit. */
  readonly statuses: TargetStatus[];
  readonly added: TargetStatus[];
  readonly removed: TargetStatus[];
  /** Damage-equivalent, 0–150. */
  readonly appliedPower: number;
  readonly reactions: ReactionNote[];
}

/**
 * Deterministic target reaction. Pure: the caller owns the stored statuses
 * and passes the current list in.
 */
export function resolveTarget(
  spell: SpellSuccess,
  targetId: TargetId,
  currentStatuses: readonly TargetStatus[],
): TargetResolution {
  const target = TARGET_BY_ID[targetId];
  const next = new Set<TargetStatus>(currentStatuses);
  const removed = new Set<TargetStatus>();
  const reactions: ReactionNote[] = [];
  let powerMult = 1;

  if (!target) {
    return {
      statuses: [...next],
      added: [],
      removed: [],
      appliedPower: spell.stats.power,
      reactions,
    };
  }

  /* 1. Void dispels everything first. */
  if (spell.statuses.includes('dispelled')) {
    for (const status of [...next]) {
      if (status !== 'dispelled' && status !== 'transmuted') {
        next.delete(status);
        removed.add(status);
      }
    }
  }

  /* 2. Material reaction. */
  const materialHit = findMaterialReaction(spell.element, target.material);
  if (materialHit) {
    powerMult *= materialHit.powerMult;
    for (const status of materialHit.removes) {
      if (next.delete(status)) removed.add(status);
    }
    for (const status of materialHit.adds) next.add(status);
    reactions.push({ labelTH: materialHit.labelTH, noteTH: materialHit.noteTH });
  }

  /* 3. Secondary element reacts too (weaker). */
  if (spell.secondaryElement) {
    const secondaryHit = findMaterialReaction(spell.secondaryElement, target.material);
    if (secondaryHit && secondaryHit.element !== spell.element) {
      powerMult *= 1 + (secondaryHit.powerMult - 1) * 0.4;
      for (const status of secondaryHit.adds) next.add(status);
      reactions.push({
        labelTH: `ธาตุรอง: ${secondaryHit.labelTH}`,
        noteTH: secondaryHit.noteTH,
      });
    }
  }

  /* 4. Status-driven chain reactions. */
  for (const statusReaction of findStatusReactions(spell.element, [...next])) {
    powerMult *= statusReaction.powerMult;
    for (const status of statusReaction.removes) {
      if (next.delete(status)) removed.add(status);
    }
    for (const status of statusReaction.adds) next.add(status);
    reactions.push({
      labelTH: statusReaction.labelTH,
      noteTH: statusReaction.noteTH,
    });
  }

  /* 5. Spell's own statuses. */
  for (const status of spell.statuses) {
    if (status === 'dispelled') {
      next.add(status);
      continue;
    }
    next.add(status);
  }

  const added = [...next].filter((s) => !currentStatuses.includes(s));

  return {
    statuses: [...next],
    added,
    removed: [...removed],
    appliedPower: Math.round(spell.stats.power * powerMult),
    reactions,
  };
}

/** Starting status list for a target, since targets can begin pre-affected. */
export function initialStatuses(targetId: TargetId): TargetStatus[] {
  const target = TARGET_BY_ID[targetId];
  return target ? [...target.baseStatuses] : [];
}
