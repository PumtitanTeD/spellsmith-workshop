/**
 * Persisted game-state contracts.
 *
 * Everything in this module is plain data so it can be serialised losslessly.
 * The live engine result (`SpellResult`) is never stored: only the small,
 * display-only `snapshot` is kept, so a save stays valid even if the engine
 * gains new fields later.
 */

import { emptyDiscovery } from '../engine/discovery';
import { RUNES } from '../data/runes';
import type {
  ArchetypeId,
  DiscoveryState,
  ElementId,
  FormId,
  RuneCategory,
  RuneId,
  SpellStats,
  TargetId,
  TargetStatus,
} from '../engine/types';

/** A spell the player keeps in their book. Rune order is meaningful. */
export interface SpellbookEntry {
  /** from `createId()` */
  id: string;
  /** 1..60 chars, trimmed */
  name: string;
  /** 1..3 runes, order preserved */
  runes: RuneId[];
  /** uint32 */
  seed: number;
  /** epoch ms */
  createdAt: number;
  updatedAt: number;
  snapshot: {
    nameTH: string;
    archetype: ArchetypeId;
    element: ElementId;
    form: FormId;
    stats: SpellStats;
    statuses: TargetStatus[];
    tags: string[];
  };
}

export type MotionPreference = 'auto' | 'on' | 'off';

export interface AppSettings {
  motion: MotionPreference;
  seenIntro: boolean;
  /** `'all'` or a rune category, used to remember the library filter. */
  libraryCategory: string | null;
  /** A `TargetId`; validated against `TARGETS` on load. */
  targetId: string;
}

export const SAVE_VERSION = 2;
export const STORAGE_KEY = 'spellsmith.save.v2';

export interface PersistedState {
  version: typeof SAVE_VERSION;
  spellbook: SpellbookEntry[];
  discovery: DiscoveryState;
  unlocked: RuneId[];
  settings: AppSettings;
}

/** Shared with the share-code format so both agree on "name too long". */
export const MAX_SPELL_NAME_LENGTH = 60;

export const MIN_SPELL_NAME_LENGTH = 1;

export const DEFAULT_TARGET_ID: TargetId = 'training_dummy';

export const DEFAULT_MOTION: MotionPreference = 'auto';

/** Runes every player owns from the first second (`always` unlock). */
export function starterRuneIds(): RuneId[] {
  return RUNES.filter((rune) => rune.unlock.kind === 'always').map((rune) => rune.id);
}

export function createDefaultSettings(): AppSettings {
  return {
    motion: DEFAULT_MOTION,
    seenIntro: false,
    libraryCategory: 'all',
    targetId: DEFAULT_TARGET_ID,
  };
}

export function createDefaultState(): PersistedState {
  return {
    version: SAVE_VERSION,
    spellbook: [],
    discovery: emptyDiscovery(),
    unlocked: starterRuneIds(),
    settings: createDefaultSettings(),
  };
}

/** Runtime list of the categories `libraryCategory` accepts, plus `'all'`. */
export const LIBRARY_CATEGORIES: readonly (RuneCategory | 'all')[] = [
  'all',
  'element',
  'form',
  'behavior',
  'property',
  'special',
];
