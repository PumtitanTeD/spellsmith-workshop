import { RUNES } from '../data/runes';
import type {
  ArchetypeId,
  DiscoveryState,
  ElementId,
  ResonanceId,
  RuneId,
  SpellSuccess,
  StatKey,
  TargetStatus,
  UnlockTrigger,
} from './types';

export function emptyDiscovery(): DiscoveryState {
  return {
    totalCasts: 0,
    savedSpells: 0,
    statBest: { power: 0, radius: 0, duration: 0, speed: 0, stability: 0 },
    statusesSeen: [],
    archetypesSeen: [],
    elementsSeen: [],
    resonancesSeen: [],
    runesUsed: [],
    maxRuneCount: 0,
  };
}

const STAT_KEYS: readonly StatKey[] = ['power', 'radius', 'duration', 'speed', 'stability'];

function pushUnique<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? [...list] : [...list, value];
}

/** Fold one successful cast into the discovery record. */
export function recordCast(
  state: DiscoveryState,
  spell: SpellSuccess,
  observedStatuses: readonly TargetStatus[],
  runeCount: number,
): DiscoveryState {
  const statBest = { ...state.statBest };
  for (const key of STAT_KEYS) {
    statBest[key] = Math.max(statBest[key], spell.stats[key]);
  }

  let statusesSeen = [...state.statusesSeen];
  for (const status of [...spell.statuses, ...observedStatuses]) {
    statusesSeen = pushUnique(statusesSeen, status);
  }

  let archetypesSeen = state.archetypesSeen;
  archetypesSeen = pushUnique(archetypesSeen, spell.archetype as ArchetypeId);

  let elementsSeen = state.elementsSeen;
  elementsSeen = pushUnique(elementsSeen, spell.element as ElementId);
  if (spell.secondaryElement) {
    elementsSeen = pushUnique(elementsSeen, spell.secondaryElement as ElementId);
  }

  let resonancesSeen = state.resonancesSeen;
  if (spell.resonance) {
    resonancesSeen = pushUnique(resonancesSeen, spell.resonance.id as ResonanceId);
  }

  let runesUsed = [...state.runesUsed];
  for (const rune of spell.canonicalId.split('>')) {
    if (rune && rune !== '∅') runesUsed = pushUnique(runesUsed, rune as RuneId);
  }

  return {
    ...state,
    totalCasts: state.totalCasts + 1,
    statBest,
    statusesSeen,
    archetypesSeen,
    elementsSeen,
    resonancesSeen,
    runesUsed,
    maxRuneCount: Math.max(state.maxRuneCount, runeCount),
  };
}

export function recordSavedSpells(state: DiscoveryState, savedSpells: number): DiscoveryState {
  return { ...state, savedSpells };
}

/* ------------------------------------------------------------------ */
/* Unlock evaluation                                                   */
/* ------------------------------------------------------------------ */

export function isTriggerMet(state: DiscoveryState, trigger: UnlockTrigger): boolean {
  switch (trigger.kind) {
    case 'always':
      return true;
    case 'totalCasts':
      return state.totalCasts >= trigger.atLeast;
    case 'stat':
      return state.statBest[trigger.stat] >= trigger.atLeast;
    case 'statusesSeen':
      return state.statusesSeen.length >= trigger.atLeast;
    case 'archetypesSeen':
      return state.archetypesSeen.length >= trigger.atLeast;
    case 'elementsSeen':
      return state.elementsSeen.length >= trigger.atLeast;
    case 'runeCount':
      return state.maxRuneCount >= trigger.atLeast;
    case 'resonanceSeen':
      return state.resonancesSeen.includes(trigger.id);
    case 'savedSpells':
      return state.savedSpells >= trigger.atLeast;
    default:
      return false;
  }
}

/** Progress toward a trigger, for the "how to unlock" UI. */
export function triggerProgress(
  state: DiscoveryState,
  trigger: UnlockTrigger,
): { current: number; target: number } {
  switch (trigger.kind) {
    case 'always':
      return { current: 1, target: 1 };
    case 'totalCasts':
      return { current: state.totalCasts, target: trigger.atLeast };
    case 'stat':
      return { current: state.statBest[trigger.stat], target: trigger.atLeast };
    case 'statusesSeen':
      return { current: state.statusesSeen.length, target: trigger.atLeast };
    case 'archetypesSeen':
      return { current: state.archetypesSeen.length, target: trigger.atLeast };
    case 'elementsSeen':
      return { current: state.elementsSeen.length, target: trigger.atLeast };
    case 'runeCount':
      return { current: state.maxRuneCount, target: trigger.atLeast };
    case 'resonanceSeen':
      return { current: state.resonancesSeen.includes(trigger.id) ? 1 : 0, target: 1 };
    case 'savedSpells':
      return { current: state.savedSpells, target: trigger.atLeast };
    default:
      return { current: 0, target: 1 };
  }
}

/** Runes whose unlock condition is now satisfied but are not yet unlocked. */
export function newlyUnlocked(
  state: DiscoveryState,
  unlocked: readonly RuneId[],
): RuneId[] {
  return RUNES.filter((rune) => !unlocked.includes(rune.id) && isTriggerMet(state, rune.unlock)).map(
    (rune) => rune.id,
  );
}

const STAT_LABELS: Record<StatKey, string> = {
  power: 'พลัง',
  radius: 'รัศมี',
  duration: 'ระยะเวลา',
  speed: 'ความเร็ว',
  stability: 'เสถียร',
};

/** Compact label for a rune card — must fit ~11 characters. */
export function shortTriggerLabel(trigger: UnlockTrigger): string {
  switch (trigger.kind) {
    case 'always':
      return 'พร้อมใช้';
    case 'totalCasts':
      return `ร่าย ${trigger.atLeast} ครั้ง`;
    case 'stat':
      return `${STAT_LABELS[trigger.stat]} ${trigger.atLeast}`;
    case 'statusesSeen':
      return `สถานะ ${trigger.atLeast} แบบ`;
    case 'archetypesSeen':
      return `รูปแบบ ${trigger.atLeast}`;
    case 'elementsSeen':
      return `ธาตุ ${trigger.atLeast} ชนิด`;
    case 'runeCount':
      return `${trigger.atLeast} ช่อง`;
    case 'resonanceSeen':
      return trigger.id === 'duet' ? 'รูนซ้ำ 2 ครั้ง' : 'รูนซ้ำ 3 ครั้ง';
    case 'savedSpells':
      return `บันทึก ${trigger.atLeast} สูตร`;
    default:
      return '';
  }
}

export function progressLabel(trigger: UnlockTrigger): string {
  switch (trigger.kind) {
    case 'always':
      return 'ใช้ได้ตั้งแต่เริ่ม';
    case 'totalCasts':
      return `ร่ายคาถาให้ครบ ${trigger.atLeast} ครั้ง`;
    case 'stat':
      return `ทำคาถาที่มี${STAT_LABELS[trigger.stat]} ${trigger.atLeast} ขึ้นไป`;
    case 'statusesSeen':
      return `เห็นสถานะบนเป้าครบ ${trigger.atLeast} แบบ`;
    case 'archetypesSeen':
      return `สร้างคาถาครบ ${trigger.atLeast} รูปแบบ`;
    case 'elementsSeen':
      return `ใช้ธาตุครบ ${trigger.atLeast} ธาตุ`;
    case 'runeCount':
      return `ใส่รูนครบ ${trigger.atLeast} ช่อง`;
    case 'resonanceSeen':
      return 'สร้างเรโซแนนซ์ที่กำหนด';
    case 'savedSpells':
      return `บันทึกคาถาลงสมุดเวท ${trigger.atLeast} สูตร`;
    default:
      return '';
  }
}
