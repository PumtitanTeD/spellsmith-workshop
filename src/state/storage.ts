/**
 * Local persistence for the spellbook.
 *
 * Everything read from `localStorage` is treated as untrusted input: it is
 * parsed, field-validated, clamped and repaired. A single corrupt entry never
 * takes the whole save down, and a broken save never stops the game — the
 * caller always gets a playable state plus a `recovered` / `error` signal.
 *
 * The module never throws. Browser storage can be missing (SSR, private mode,
 * disabled cookies), full (quota) or hostile (SecurityError), so every access
 * sits inside a guard and a try/catch.
 */

import { STARTER_RUNE_IDS, isRuneId } from '../data/runes';
import { TARGETS } from '../data/targets';
import { emptyDiscovery } from '../engine/discovery';
import { castSpell } from '../engine/engine';
import { clamp, deriveSeed } from '../engine/rng';
import {
  ALL_RUNE_IDS,
  ARCHETYPE_IDS,
  ELEMENT_IDS,
  FORM_IDS,
  MAX_RUNES,
  STATUS_IDS,
  type DiscoveryState,
  type ResonanceId,
  type RuneId,
  type SpellStats,
  type StatKey,
  type TargetId,
  type TargetStatus,
} from '../engine/types';
import { createId } from '../lib/ids';
import {
  LIBRARY_CATEGORIES,
  MAX_SPELL_NAME_LENGTH,
  SAVE_VERSION,
  STORAGE_KEY,
  createDefaultSettings,
  createDefaultState,
  type AppSettings,
  type MotionPreference,
  type PersistedState,
  type SpellbookEntry,
} from './types';

/* ------------------------------------------------------------------ */
/* Result shapes                                                       */
/* ------------------------------------------------------------------ */

export interface LoadStateResult {
  state: PersistedState;
  recovered: boolean;
  error: string | null;
}

export interface SaveStateResult {
  ok: boolean;
  error: string | null;
}

export type ImportStateResult =
  | { ok: true; state: PersistedState }
  | { ok: false; messageTH: string };

/* ------------------------------------------------------------------ */
/* Small validation helpers                                            */
/* ------------------------------------------------------------------ */

const STAT_KEYS: readonly StatKey[] = ['power', 'radius', 'duration', 'speed', 'stability'];

/**
 * `ResonanceId` is a type-only union in the engine, so the allowlist lives
 * here. Keep it in sync with `ResonanceId`; unknown values are dropped.
 */
const RESONANCE_IDS: readonly ResonanceId[] = [
  'duet',
  'chorus',
  'elemental_trinity',
  'form_trinity',
  'ember_gale',
  'storm_conduit',
  'rime_gale',
  'magma_core',
  'tidal_frost',
  'fulminant_earth',
];

const RECOGNISED_SAVE_KEYS = ['version', 'spellbook', 'discovery', 'unlocked', 'settings'] as const;

const FALLBACK_SPELL_NAME = 'คาถาไม่มีชื่อ';

const MSG_BROKEN_JSON = 'ข้อมูลที่บันทึกไว้เสียหาย ระบบจึงเริ่มใหม่จากค่าเริ่มต้น';
const MSG_BROKEN_SHAPE = 'ข้อมูลที่บันทึกไว้มีรูปแบบไม่ถูกต้อง ระบบจึงเริ่มใหม่จากค่าเริ่มต้น';
const MSG_UNREADABLE = 'อ่านข้อมูลที่บันทึกไว้ไม่ได้ ระบบจึงเริ่มใหม่จากค่าเริ่มต้น';
const MSG_NO_STORAGE = 'เบราว์เซอร์นี้ไม่รองรับการบันทึกข้อมูลอัตโนมัติ';
const MSG_QUOTA =
  'พื้นที่บันทึกของเบราว์เซอร์เต็มแล้ว บันทึกไม่สำเร็จ กรุณาส่งออกข้อมูลสำรองแล้วลบสูตรเก่าบางส่วน';
const MSG_SAVE_FAILED = 'บันทึกข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && allowed.some((item) => item === value);
}

function isTargetId(value: unknown): value is TargetId {
  return typeof value === 'string' && TARGETS.some((target) => target.id === value);
}

function hasLocalStorage(): boolean {
  return typeof localStorage !== 'undefined';
}

/* ------------------------------------------------------------------ */
/* Discovery repair                                                    */
/* ------------------------------------------------------------------ */

function readCount(value: unknown, repair: () => void): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    repair();
    return 0;
  }
  return Math.floor(value);
}

function readStatNumber(stats: Record<string, unknown>, key: StatKey): number | null {
  const raw = stats[key];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  return clamp(raw, 0, 100);
}

function readStatBest(value: unknown, repair: () => void): Record<StatKey, number> {
  const result: Record<StatKey, number> = {
    power: 0,
    radius: 0,
    duration: 0,
    speed: 0,
    stability: 0,
  };

  if (!isRecord(value)) {
    repair();
    return result;
  }

  for (const key of STAT_KEYS) {
    const raw = value[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      result[key] = clamp(raw, 0, 100);
    } else {
      repair();
    }
  }

  return result;
}

function readIdList<T extends string>(
  value: unknown,
  allowed: readonly T[],
  repair: () => void,
): T[] {
  if (!Array.isArray(value)) {
    repair();
    return [];
  }

  const result: T[] = [];
  for (const item of value) {
    if (!isOneOf(item, allowed)) {
      repair();
      continue;
    }
    if (!result.includes(item)) result.push(item);
  }
  return result;
}

function sanitizeDiscovery(
  value: unknown,
  repair: () => void,
  savedSpellCount: number,
): DiscoveryState {
  if (!isRecord(value)) {
    repair();
    return emptyDiscovery();
  }

  return {
    totalCasts: readCount(value.totalCasts, repair),
    // never report fewer saved spells than the book actually holds
    savedSpells: Math.max(readCount(value.savedSpells, repair), savedSpellCount),
    statBest: readStatBest(value.statBest, repair),
    statusesSeen: readIdList(value.statusesSeen, STATUS_IDS, repair),
    archetypesSeen: readIdList(value.archetypesSeen, ARCHETYPE_IDS, repair),
    elementsSeen: readIdList(value.elementsSeen, ELEMENT_IDS, repair),
    resonancesSeen: readIdList(value.resonancesSeen, RESONANCE_IDS, repair),
    runesUsed: readIdList(value.runesUsed, ALL_RUNE_IDS, repair),
    maxRuneCount: clamp(readCount(value.maxRuneCount, repair), 0, MAX_RUNES),
  };
}

/* ------------------------------------------------------------------ */
/* Settings repair                                                     */
/* ------------------------------------------------------------------ */

function sanitizeSettings(value: unknown, repair: () => void): AppSettings {
  const defaults = createDefaultSettings();
  if (!isRecord(value)) {
    repair();
    return defaults;
  }

  let motion: MotionPreference = defaults.motion;
  const rawMotion: unknown = value.motion;
  if (rawMotion === 'auto' || rawMotion === 'on' || rawMotion === 'off') {
    motion = rawMotion;
  } else {
    repair();
  }

  let seenIntro = false;
  const rawSeenIntro: unknown = value.seenIntro;
  if (typeof rawSeenIntro === 'boolean') {
    seenIntro = rawSeenIntro;
  } else {
    repair();
  }

  let libraryCategory: string | null = defaults.libraryCategory;
  const rawCategory: unknown = value.libraryCategory;
  if (rawCategory === null) {
    libraryCategory = null;
  } else if (isOneOf(rawCategory, LIBRARY_CATEGORIES)) {
    libraryCategory = rawCategory;
  } else {
    repair();
  }

  let targetId: string = defaults.targetId;
  const rawTarget: unknown = value.targetId;
  if (isTargetId(rawTarget)) {
    targetId = rawTarget;
  } else {
    repair();
  }

  return { motion, seenIntro, libraryCategory, targetId };
}

/* ------------------------------------------------------------------ */
/* Unlocks (self-healing)                                              */
/* ------------------------------------------------------------------ */

function sanitizeUnlocked(value: unknown, repair: () => void): RuneId[] {
  const unlocked: RuneId[] = [];

  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item !== 'string' || !isRuneId(item)) {
        repair();
        continue;
      }
      if (!unlocked.includes(item)) unlocked.push(item);
    }
  } else {
    repair();
  }

  // The starter runes are always owned, even if a save was edited or lost them.
  for (const starter of STARTER_RUNE_IDS) {
    if (!unlocked.includes(starter)) {
      unlocked.push(starter);
      repair();
    }
  }

  return unlocked;
}

/* ------------------------------------------------------------------ */
/* Spellbook repair                                                    */
/* ------------------------------------------------------------------ */

function readEntryId(value: unknown, repair: () => void): string {
  if (typeof value === 'string' && value.trim().length > 0) return value;
  repair();
  return createId();
}

function readEntryName(value: unknown, repair: () => void): string | null {
  if (typeof value !== 'string') {
    repair();
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    repair();
    return null;
  }
  if (trimmed.length > MAX_SPELL_NAME_LENGTH) {
    repair();
    return trimmed.slice(0, MAX_SPELL_NAME_LENGTH);
  }
  return trimmed;
}

interface RuneRead {
  runes: RuneId[];
  /** True when anything had to be dropped or truncated. */
  altered: boolean;
}

function readEntryRunes(value: unknown): RuneRead {
  if (!Array.isArray(value)) return { runes: [], altered: value !== undefined };

  const runes: RuneId[] = [];
  let altered = false;

  for (const item of value) {
    if (typeof item === 'string' && isRuneId(item)) {
      runes.push(item);
    } else {
      altered = true;
    }
  }

  if (runes.length > MAX_RUNES) {
    altered = true;
    return { runes: runes.slice(0, MAX_RUNES), altered };
  }
  return { runes, altered };
}

function readTimestamp(value: unknown, repair: () => void): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    repair();
    return null;
  }
  return Math.floor(value);
}

function readSnapshot(value: unknown): SpellbookEntry['snapshot'] | null {
  if (!isRecord(value)) return null;

  const nameTH: unknown = value.nameTH;
  if (typeof nameTH !== 'string' || nameTH.trim().length === 0) return null;

  const archetype: unknown = value.archetype;
  if (!isOneOf(archetype, ARCHETYPE_IDS)) return null;

  const element: unknown = value.element;
  if (!isOneOf(element, ELEMENT_IDS)) return null;

  const form: unknown = value.form;
  if (!isOneOf(form, FORM_IDS)) return null;

  const rawStats: unknown = value.stats;
  if (!isRecord(rawStats)) return null;

  const power = readStatNumber(rawStats, 'power');
  const radius = readStatNumber(rawStats, 'radius');
  const duration = readStatNumber(rawStats, 'duration');
  const speed = readStatNumber(rawStats, 'speed');
  const stability = readStatNumber(rawStats, 'stability');
  if (power === null || radius === null || duration === null || speed === null || stability === null) {
    return null;
  }

  const rawStatuses: unknown = value.statuses;
  const rawTags: unknown = value.tags;
  if (!Array.isArray(rawStatuses) || !Array.isArray(rawTags)) return null;

  const statuses: TargetStatus[] = [];
  for (const item of rawStatuses) {
    if (!isOneOf(item, STATUS_IDS)) return null;
    if (!statuses.includes(item)) statuses.push(item);
  }

  const tags: string[] = [];
  for (const item of rawTags) {
    if (typeof item !== 'string') return null;
    tags.push(item);
  }

  const stats: SpellStats = { power, radius, duration, speed, stability };

  return {
    nameTH: nameTH.trim(),
    archetype,
    element,
    form,
    stats,
    statuses,
    tags,
  };
}

/** Rebuild a missing/corrupt snapshot from the deterministic engine. */
function buildSnapshot(
  runes: readonly RuneId[],
  seed: number,
): SpellbookEntry['snapshot'] | null {
  const result = castSpell(runes, { seed });
  if (!result.ok) return null;

  return {
    nameTH: result.nameTH,
    archetype: result.archetype,
    element: result.element,
    form: result.form,
    stats: { ...result.stats },
    statuses: [...result.statuses],
    tags: [...result.tags],
  };
}

function sanitizeEntry(value: unknown, repair: () => void): SpellbookEntry | null {
  if (!isRecord(value)) return null;

  const runeRead = readEntryRunes(value.runes);
  if (runeRead.altered) repair();
  const runes = runeRead.runes;
  if (runes.length === 0) return null; // a spell without runes cannot be cast

  const name = readEntryName(value.name, repair) ?? FALLBACK_SPELL_NAME;

  let seed: number;
  if (typeof value.seed === 'number' && Number.isFinite(value.seed)) {
    seed = Math.trunc(value.seed) >>> 0;
  } else {
    seed = deriveSeed(runes.join('>'));
    repair();
  }

  const now = Date.now();
  const createdAt = readTimestamp(value.createdAt, repair) ?? now;
  const storedUpdatedAt = readTimestamp(value.updatedAt, repair);
  const updatedAt = storedUpdatedAt === null ? createdAt : Math.max(createdAt, storedUpdatedAt);

  const id = readEntryId(value.id, repair);

  // If the rune list had to be repaired the stored snapshot describes a
  // different spell, so rebuild it from the deterministic engine instead.
  const storedSnapshot = runeRead.altered ? null : readSnapshot(value.snapshot);
  const snapshot = storedSnapshot ?? buildSnapshot(runes, seed);
  if (!snapshot) return null;

  return { id, name, runes, seed, createdAt, updatedAt, snapshot };
}

function sanitizeSpellbook(value: unknown, repair: () => void): SpellbookEntry[] {
  if (!Array.isArray(value)) {
    repair();
    return [];
  }

  const entries: SpellbookEntry[] = [];
  const ids = new Set<string>();

  for (const raw of value) {
    const entry = sanitizeEntry(raw, repair);
    if (!entry) {
      repair();
      continue;
    }
    if (ids.has(entry.id)) {
      // duplicate ids would break list keys — keep the first
      repair();
      continue;
    }
    ids.add(entry.id);
    entries.push(entry);
  }

  return entries;
}

/* ------------------------------------------------------------------ */
/* Root repair                                                         */
/* ------------------------------------------------------------------ */

interface SanitizedPersisted {
  state: PersistedState;
  recovered: boolean;
}

function looksLikeSave(value: unknown): boolean {
  return isRecord(value) && RECOGNISED_SAVE_KEYS.some((key) => key in value);
}

function sanitizePersisted(value: unknown): SanitizedPersisted | null {
  if (!looksLikeSave(value) || !isRecord(value)) return null;

  let repaired = false;
  const repair = (): void => {
    repaired = true;
  };

  const rawVersion: unknown = value.version;
  const storedVersion =
    typeof rawVersion === 'number' && Number.isFinite(rawVersion) ? Math.trunc(rawVersion) : 0;
  const recovered = storedVersion !== SAVE_VERSION;

  const spellbook = sanitizeSpellbook(value.spellbook, repair);
  const discovery = sanitizeDiscovery(value.discovery, repair, spellbook.length);
  const unlocked = sanitizeUnlocked(value.unlocked, repair);
  const settings = sanitizeSettings(value.settings, repair);

  const state: PersistedState = {
    version: SAVE_VERSION,
    spellbook,
    discovery,
    unlocked,
    settings,
  };

  return { state, recovered: recovered || repaired };
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

/**
 * Read the saved state. Always returns a playable state: corrupt data is
 * replaced or salvaged and reported through `recovered` / `error`.
 */
export function loadState(): LoadStateResult {
  try {
    if (!hasLocalStorage()) {
      return { state: createDefaultState(), recovered: false, error: MSG_NO_STORAGE };
    }

    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null || raw.trim().length === 0) {
      return { state: createDefaultState(), recovered: false, error: null };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { state: createDefaultState(), recovered: true, error: MSG_BROKEN_JSON };
    }

    const sanitized = sanitizePersisted(parsed);
    if (!sanitized) {
      return { state: createDefaultState(), recovered: true, error: MSG_BROKEN_SHAPE };
    }

    return { state: sanitized.state, recovered: sanitized.recovered, error: null };
  } catch {
    return { state: createDefaultState(), recovered: false, error: MSG_UNREADABLE };
  }
}

function isQuotaError(error: unknown): boolean {
  if (!isRecord(error)) return false;
  return (
    error.name === 'QuotaExceededError' ||
    error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    error.code === 22 ||
    error.code === 1014 ||
    error.code === 'QUOTA_EXCEEDED_ERR'
  );
}

/** Persist the state. Never throws; a full disk is reported, not fatal. */
export function saveState(state: PersistedState): SaveStateResult {
  try {
    if (!hasLocalStorage()) return { ok: false, error: MSG_NO_STORAGE };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true, error: null };
  } catch (error) {
    return { ok: false, error: isQuotaError(error) ? MSG_QUOTA : MSG_SAVE_FAILED };
  }
}

/** Remove the saved state. Never throws. */
export function clearState(): void {
  try {
    if (!hasLocalStorage()) return;
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* nothing sensible to do — the caller only wants the slot cleared */
  }
}

/** Pretty-printed backup the player can keep or paste back in. */
export function exportStateJson(state: PersistedState): string {
  try {
    return JSON.stringify(state, null, 2);
  } catch {
    return '{}';
  }
}

/**
 * Validate a user-pasted JSON backup exactly like a stored save.
 * Never throws; corrupt input produces a short Thai explanation.
 */
export function importStateJson(raw: string): ImportStateResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, messageTH: 'ยังไม่มีข้อมูลให้เลือก กรุณาวางข้อมูลสำรองทั้งก้อนลงในช่อง' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, messageTH: 'ข้อมูลสำรองนี้ไม่ใช่ JSON ที่ถูกต้อง กรุณาตรวจสอบการคัดลอก' };
  }

  const sanitized = sanitizePersisted(parsed);
  if (!sanitized) {
    return { ok: false, messageTH: 'ข้อมูลสำรองนี้มีรูปแบบไม่ถูกต้อง จึงนำเข้าไม่ได้' };
  }

  return { ok: true, state: sanitized.state };
}

/* Convenience re-exports so UI code can import the state contract and its
 * defaults from one place. */
export {
  SAVE_VERSION,
  STORAGE_KEY,
  createDefaultSettings,
  createDefaultState,
  starterRuneIds,
  type AppSettings,
  type MotionPreference,
  type PersistedState,
  type SpellbookEntry,
} from './types';
