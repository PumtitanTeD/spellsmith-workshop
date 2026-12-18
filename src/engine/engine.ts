import { getRune, isRuneId } from '../data/runes';
import { detectCombo } from './combos';
import { ELEMENT_PALETTES } from './palettes';
import { detectResonance } from './resonance';
import { deriveSeed } from './rng';
import {
  BEHAVIOR_PROFILES,
  ELEMENT_PROFILES,
  FORM_PROFILES,
  POSITION_BONUS,
  PROPERTY_PROFILES,
  SLOT_WEIGHT,
  SPECIAL_PROFILES,
  STAT_MAX,
  STAT_MIN,
} from './tables';
import {
  ENGINE_VERSION,
  MAX_RUNES,
  MIN_RUNES,
  type ArchetypeId,
  type BehaviorId,
  type ElementId,
  type FailureCode,
  type FormId,
  type PropertyId,
  type RuneCategory,
  type RuneId,
  type SpecialId,
  type SpellFailureResult,
  type SpellResult,
  type SpellStats,
  type SpellSuccess,
  type StatContribution,
  type StatKey,
  type TargetStatus,
  type VfxProfile,
} from './types';

const STAT_KEYS: readonly StatKey[] = ['power', 'radius', 'duration', 'speed', 'stability'];

export interface CastOptions {
  /** Explicit seed (share codes carry one). Defaults to a hash of the runes. */
  readonly seed?: number;
  /** Runes the player has actually unlocked. Omit to skip the check. */
  readonly unlocked?: readonly RuneId[];
}

/* ------------------------------------------------------------------ */
/* Category helpers                                                    */
/* ------------------------------------------------------------------ */

function categoryOf(rune: RuneId): RuneCategory {
  return getRune(rune)?.category ?? 'element';
}

function isElementRune(rune: RuneId): rune is ElementId {
  return categoryOf(rune) === 'element';
}

function isFormRune(rune: RuneId): rune is FormId {
  return categoryOf(rune) === 'form';
}

function isBehaviorRune(rune: RuneId): rune is BehaviorId {
  return categoryOf(rune) === 'behavior';
}

function firstOf<T extends RuneId>(
  runes: readonly RuneId[],
  guard: (r: RuneId) => r is T,
): T | undefined {
  for (const rune of runes) if (guard(rune)) return rune;
  return undefined;
}

/* ------------------------------------------------------------------ */
/* Failure helpers                                                     */
/* ------------------------------------------------------------------ */

function failure(
  canonicalId: string,
  seed: number,
  runes: readonly RuneId[],
  code: FailureCode,
  messageTH: string,
  hintTH: string,
  involved: readonly RuneId[],
): SpellFailureResult {
  return {
    ok: false,
    status: 'failure',
    canonicalId,
    failure: { code, messageTH, hintTH, involved },
    runes,
    seed,
    engineVersion: ENGINE_VERSION,
  };
}

/* ------------------------------------------------------------------ */
/* Manifestation defaults                                              */
/* ------------------------------------------------------------------ */

const BEHAVIOR_DEFAULT_FORM: Readonly<Record<BehaviorId, FormId>> = {
  burst: 'orb',
  chain: 'beam',
  orbit: 'ring',
  pierce: 'spike',
  seek: 'orb',
  pulse: 'ring',
};

const ELEMENT_DEFAULT_FORM: Readonly<Record<ElementId, FormId>> = {
  fire: 'orb',
  water: 'wave',
  ice: 'spike',
  lightning: 'beam',
  wind: 'wave',
  earth: 'shield',
};

const FORM_ARCHETYPE: Readonly<Record<FormId, ArchetypeId>> = {
  orb: 'ember_orb',
  beam: 'lance_beam',
  wave: 'frost_wave',
  shield: 'ward_shield',
  ring: 'sigil_ring',
  spike: 'thorn_spike',
};

const BEHAVIOR_ARCHETYPE: Readonly<Record<BehaviorId, ArchetypeId>> = {
  burst: 'rupture_burst',
  chain: 'chain_arc',
  orbit: 'orbit_swarm',
  pierce: 'lance_beam',
  seek: 'seeker_volley',
  pulse: 'resonant_chorus',
};

function pickArchetype(
  form: FormId,
  behavior: BehaviorId | undefined,
  specials: readonly RuneId[],
): ArchetypeId {
  if (specials.includes('void') || specials.includes('gravity')) return 'vortex_field';
  if (specials.includes('time')) return 'temporal_field';
  if (behavior) return BEHAVIOR_ARCHETYPE[behavior];
  if (specials.includes('echo')) return 'resonant_chorus';
  return FORM_ARCHETYPE[form];
}

/* ------------------------------------------------------------------ */
/* Main cast                                                           */
/* ------------------------------------------------------------------ */

/**
 * Resolve an ordered rune sequence into a spell.
 *
 * Pure and deterministic: same runes + same seed ⇒ identical result,
 * byte for byte. Randomness exists only inside the VFX renderer.
 */
export function castSpell(rawRunes: readonly string[], options: CastOptions = {}): SpellResult {
  const canonicalId = rawRunes.length > 0 ? rawRunes.join('>') : '∅';
  const seed = options.seed ?? deriveSeed(canonicalId);

  if (rawRunes.length < MIN_RUNES) {
    return failure(
      canonicalId,
      seed,
      [],
      'EMPTY',
      'ยังไม่มีรูนบนโต๊ะเวท',
      'ลากรูนอย่างน้อยหนึ่งรูนจากคลังด้านขวาลงในช่อง',
      [],
    );
  }

  if (rawRunes.length > MAX_RUNES) {
    return failure(
      canonicalId,
      seed,
      [],
      'TOO_MANY_RUNES',
      `วางรูนได้สูงสุด ${MAX_RUNES} ช่อง`,
      'เอารูนออกก่อนแล้วลองผสมใหม่',
      [],
    );
  }

  const unknown = rawRunes.filter((rune) => !isRuneId(rune));
  if (unknown.length > 0) {
    return failure(
      canonicalId,
      seed,
      [],
      'UNKNOWN_RUNE',
      'พบรูนที่ไม่รู้จักในสูตรนี้',
      'ตรวจรหัสสูตรอีกครั้ง หรือเลือกใหม่จากคลังรูน',
      [],
    );
  }

  const runes = rawRunes as readonly RuneId[];

  if (options.unlocked) {
    const locked = runes.filter((rune) => !options.unlocked?.includes(rune));
    if (locked.length > 0) {
      const names = locked.map((r) => getRune(r)?.nameTH ?? r).join(', ');
      return failure(
        canonicalId,
        seed,
        runes,
        'LOCKED_RUNE',
        `ยังปลดล็อกรูน ${names} ไม่ได้`,
        'ทำเงื่อนไขค้นพบของรูนนั้นก่อน แล้วกลับมาลองอีกครั้ง',
        locked,
      );
    }
  }

  /* ---- essence ---- */
  const elementRunes = runes.filter(isElementRune);
  if (elementRunes.length === 0) {
    return failure(
      canonicalId,
      seed,
      runes,
      'NO_ESSENCE',
      'คาถานี้ไม่มีธาตุหล่อเลี้ยง',
      'เพิ่มรูนหมวดธาตุอย่างน้อยหนึ่งรูน — รูปร่างและพฤติกรรมต้องมีธาตุให้ห่อหุ้ม',
      runes.filter((r) => categoryOf(r) !== 'element'),
    );
  }

  const primaryElement = elementRunes[0] as ElementId;
  const secondaryElement = elementRunes.find((e) => e !== primaryElement) ?? null;

  /* ---- structural conflicts ---- */
  const mirrorCount = runes.filter((r) => r === 'mirror').length;
  const timeCount = runes.filter((r) => r === 'time').length;

  if (mirrorCount >= 2) {
    return failure(
      canonicalId,
      seed,
      runes,
      'MIRROR_FEEDBACK',
      'เงาสะท้อนเงาจนเกิดวงจรป้อนกลับไม่สิ้นสุด',
      'ใช้รูนเงาเพียงครั้งเดียว — ถ้าต้องการพลังซ้อน ให้ใช้รูนประสานหรือทวีแทน',
      ['mirror'],
    );
  }

  if (timeCount >= 2) {
    return failure(
      canonicalId,
      seed,
      runes,
      'TEMPORAL_LOOP',
      'เวลาที่ซ้อนกันสองชั้นย้อนกลับมาหาตัวเอง',
      'รูนกาลใช้ได้ทีละรูนเท่านั้น ลองจับคู่กับสะท้อนเสียงเพื่อให้ได้ผลคล้ายกัน',
      ['time'],
    );
  }

  /* ---- elemental discord ---- */
  const hasFire = elementRunes.includes('fire');
  const hasIce = elementRunes.includes('ice');
  const hasStabilize = runes.includes('stabilize');
  const hasTransmute = runes.includes('transmute');

  if (hasFire && hasIce && !hasStabilize && !hasTransmute) {
    return failure(
      canonicalId,
      seed,
      runes,
      'ELEMENTAL_DISCORD',
      'เพลิงกับน้ำค้างแข็งต้านกันจนคาถาแตกสลาย',
      'เพิ่มรูนสถิตหรือรูนแปรธาตุเพื่อประสานสองธาตุนี้เข้าด้วยกัน',
      ['fire', 'ice'],
    );
  }

  /* ---- combos ---- */
  const forms = new Set<FormId>(runes.filter(isFormRune));
  const behaviors = new Set<BehaviorId>(runes.filter(isBehaviorRune));
  const properties = new Set<PropertyId>(
    runes.filter((r) => categoryOf(r) === 'property') as PropertyId[],
  );
  const specials = new Set<SpecialId>(
    runes.filter((r) => categoryOf(r) === 'special') as SpecialId[],
  );
  const combo = detectCombo({
    elements: new Set(elementRunes),
    forms,
    behaviors,
    properties,
    specials,
    runeCount: runes.length,
  });

  /* ---- void consumption ---- */
  if (specials.has('void') && !hasStabilize && combo.result?.id !== 'hollow_mirror') {
    return failure(
      canonicalId,
      seed,
      runes,
      'VOID_CONSUMPTION',
      'สุญญากาศกลืนคาถาของตัวเองจนหมด',
      'สุญญากาศต้องมีรูนสถิตค้ำไว้ หรือประกบคู่กับรูนเงาเพื่อสร้างกระจกกลวง',
      ['void'],
    );
  }

  /* ---- compute ---- */
  const stats = computeStats(runes, primaryElement, secondaryElement, combo.mods);

  if (stats.stability < 22) {
    return failure(
      canonicalId,
      seed,
      runes,
      'UNSTABLE_COLLAPSE',
      'คาถาไม่เสถียรพอและล่มสลายก่อนออกจากวงเวท',
      'เพิ่มรูนสถิต ลดรูนทวี หรือเปลี่ยนธาตุให้มั่นคงขึ้น',
      runes,
    );
  }

  const behavior = firstOf(runes, isBehaviorRune);
  const form: FormId =
    firstOf(runes, isFormRune) ??
    (behavior ? BEHAVIOR_DEFAULT_FORM[behavior] : ELEMENT_DEFAULT_FORM[primaryElement]);

  const archetype = pickArchetype(form, behavior, [...specials]);

  const resonance = detectResonance(runes);

  const statuses = collectStatuses(runes, primaryElement, secondaryElement, combo.mods.statuses);

  const count = Math.max(computeCount(runes, behavior), combo.mods.count, 1);

  const tags = new Set<string>();
  for (const rune of runes) {
    const def = getRune(rune);
    if (def) for (const tag of def.tags) tags.add(tag);
  }
  for (const tag of combo.mods.tags) tags.add(tag);
  if (resonance.result) tags.add('resonance');
  if (combo.result) tags.add('combo');

  const vfx = buildVfx(archetype, primaryElement, secondaryElement, stats, statuses, seed, count);

  const nameTH = combo.result
    ? combo.result.nameTH
    : `${ELEMENT_PROFILES[primaryElement].wordTH}${FORM_PROFILES[form].wordTH}${
        behavior ? BEHAVIOR_PROFILES[behavior].wordTH : ''
      }`;

  const nameEN = combo.result
    ? combo.result.nameTH
    : `${ELEMENT_PROFILES[primaryElement].wordEN} ${FORM_PROFILES[form].wordEN}${
        behavior ? ` ${BEHAVIOR_PROFILES[behavior].wordEN}` : ''
      }`;

  return {
    ok: true,
    status: 'success',
    canonicalId,
    nameTH,
    nameEN,
    element: primaryElement,
    secondaryElement,
    form,
    archetype,
    stats,
    statuses,
    tags: [...tags],
    resonance: resonance.result,
    combo: combo.result,
    vfx,
    contributions: computeContributions(runes),
    seed,
    engineVersion: ENGINE_VERSION,
  };
}

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

function roundStat(value: number): number {
  const clamped = value < STAT_MIN ? STAT_MIN : value > STAT_MAX ? STAT_MAX : value;
  return Math.round(clamped);
}

function computeStats(
  runes: readonly RuneId[],
  primary: ElementId,
  secondary: ElementId | null,
  comboMods: { power: number; radius: number; duration: number; speed: number; stability: number },
): SpellStats {
  const stats: SpellStats = { ...ELEMENT_PROFILES[primary].base };

  if (secondary) {
    const secondaryBase = ELEMENT_PROFILES[secondary].base;
    for (const key of STAT_KEYS) {
      stats[key] = stats[key] + (secondaryBase[key] - stats[key]) * 0.32;
    }
  }

  runes.forEach((rune, index) => {
    const weight = SLOT_WEIGHT[index] ?? 1;
    const mult = multiplierFor(rune);
    for (const key of STAT_KEYS) {
      const m = mult[key];
      if (m !== undefined) stats[key] *= 1 + (m - 1) * weight;
    }
    const bonus = POSITION_BONUS[categoryOf(rune)][index];
    if (bonus) {
      for (const key of STAT_KEYS) {
        const delta = bonus[key];
        if (delta !== undefined) stats[key] += delta * weight;
      }
    }
  });

  const resonance = detectResonance(runes);
  stats.power *= resonance.powerMult;
  stats.radius *= resonance.radiusMult;
  stats.duration *= resonance.durationMult;
  stats.stability *= resonance.stabilityMult;

  stats.power *= comboMods.power;
  stats.radius *= comboMods.radius;
  stats.duration *= comboMods.duration;
  stats.speed *= comboMods.speed;
  stats.stability *= comboMods.stability;

  stats.power = roundStat(stats.power);
  stats.radius = roundStat(stats.radius);
  stats.duration = roundStat(stats.duration);
  stats.speed = roundStat(stats.speed);
  stats.stability = roundStat(stats.stability);
  return stats;
}

function multiplierFor(rune: RuneId): Partial<Record<StatKey, number>> {
  const category = categoryOf(rune);
  switch (category) {
    case 'form':
      return FORM_PROFILES[rune as FormId].mult;
    case 'behavior':
      return BEHAVIOR_PROFILES[rune as BehaviorId].mult;
    case 'property':
      return PROPERTY_PROFILES[rune as keyof typeof PROPERTY_PROFILES].mult;
    case 'special':
      return SPECIAL_PROFILES[rune as keyof typeof SPECIAL_PROFILES].mult;
    default:
      return {};
  }
}

function computeContributions(runes: readonly RuneId[]): StatContribution[] {
  return runes.map((rune, index) => {
    const def = getRune(rune);
    const weight = SLOT_WEIGHT[index] ?? 1;
    const mult = multiplierFor(rune);
    const bonus = POSITION_BONUS[categoryOf(rune)][index];
    const deltas: Partial<Record<StatKey, number>> = {};
    for (const key of STAT_KEYS) {
      let delta = 0;
      const m = mult[key];
      if (m !== undefined) delta += (m - 1) * weight * 40;
      const flat = bonus[key];
      if (flat !== undefined) delta += flat * weight;
      if (Math.abs(delta) >= 0.5) deltas[key] = Math.round(delta * 10) / 10;
    }
    return {
      runeId: rune,
      slot: index,
      labelTH: def?.nameTH ?? rune,
      deltas: deltas as Partial<SpellStats>,
    };
  });
}

function computeCount(runes: readonly RuneId[], behavior: BehaviorId | undefined): number {
  let count = behavior ? BEHAVIOR_PROFILES[behavior].count : 1;
  for (const rune of runes) {
    if (categoryOf(rune) === 'property') {
      count += PROPERTY_PROFILES[rune as keyof typeof PROPERTY_PROFILES].extraCount;
    }
    if (categoryOf(rune) === 'special') {
      count = Math.round(count * SPECIAL_PROFILES[rune as keyof typeof SPECIAL_PROFILES].countMultiplier);
    }
  }
  return count;
}

/* ------------------------------------------------------------------ */
/* Statuses & VFX                                                      */
/* ------------------------------------------------------------------ */

function collectStatuses(
  runes: readonly RuneId[],
  primary: ElementId,
  secondary: ElementId | null,
  comboStatuses: readonly TargetStatus[],
): TargetStatus[] {
  const out = new Set<TargetStatus>();
  for (const status of ELEMENT_PROFILES[primary].statuses) out.add(status);
  if (secondary) for (const status of ELEMENT_PROFILES[secondary].statuses) out.add(status);

  for (const rune of runes) {
    const category = categoryOf(rune);
    if (category === 'form') {
      const profile = FORM_PROFILES[rune as FormId];
      for (const status of profile.statuses ?? []) out.add(status);
    }
    if (category === 'special') {
      const profile = SPECIAL_PROFILES[rune as keyof typeof SPECIAL_PROFILES];
      for (const status of profile.statuses) out.add(status);
    }
  }
  for (const status of comboStatuses) out.add(status);
  return [...out];
}

function buildVfx(
  archetype: ArchetypeId,
  element: ElementId,
  secondary: ElementId | null,
  stats: SpellStats,
  statuses: readonly TargetStatus[],
  seed: number,
  count: number,
): VfxProfile {
  const palette = ELEMENT_PALETTES[element];
  return {
    archetype,
    element,
    secondaryElement: secondary,
    palette,
    intensity: Math.min(1, Math.max(0.15, stats.power / 100)),
    scale: Math.min(1, Math.max(0.15, stats.radius / 100)),
    velocity: Math.min(1, Math.max(0.1, stats.speed / 100)),
    count: Math.min(12, Math.max(1, count)),
    hasTrail: stats.speed >= 45,
    hasShockwave: stats.power >= 55,
    hasAura: stats.duration >= 55,
    hasDebris: archetype === 'thorn_spike' || archetype === 'rupture_burst',
    statuses,
    seed,
  };
}

/* ------------------------------------------------------------------ */
/* Convenience                                                         */
/* ------------------------------------------------------------------ */

/** The canonical ordering key used by share codes and spellbook entries. */
export function canonicalFor(runes: readonly string[]): string {
  return runes.length > 0 ? runes.join('>') : '∅';
}

export function isSpellSuccess(result: SpellResult): result is SpellSuccess {
  return result.ok;
}
