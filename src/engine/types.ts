/**
 * Spellsmith Workshop — core spell-engine contracts.
 *
 * The engine is a *pure* function of `(runeIds, seed, engineVersion)`.
 * Nothing in this file may import React, touch the DOM or read storage:
 * it is the deterministic heart of the game and must stay unit-testable.
 */

export const ENGINE_VERSION = '1.0.0';

/* ------------------------------------------------------------------ */
/* Runes                                                               */
/* ------------------------------------------------------------------ */

export const RUNE_CATEGORIES = ['element', 'form', 'behavior', 'property', 'special'] as const;
export type RuneCategory = (typeof RUNE_CATEGORIES)[number];

export const ELEMENT_IDS = ['fire', 'water', 'ice', 'lightning', 'wind', 'earth'] as const;
export const FORM_IDS = ['orb', 'beam', 'wave', 'shield', 'ring', 'spike'] as const;
export const BEHAVIOR_IDS = ['burst', 'chain', 'orbit', 'pierce', 'seek', 'pulse'] as const;
export const PROPERTY_IDS = ['amplify', 'expand', 'swift', 'linger', 'split', 'stabilize'] as const;
export const SPECIAL_IDS = ['gravity', 'time', 'mirror', 'void', 'echo', 'transmute'] as const;

export type ElementId = (typeof ELEMENT_IDS)[number];
export type FormId = (typeof FORM_IDS)[number];
export type BehaviorId = (typeof BEHAVIOR_IDS)[number];
export type PropertyId = (typeof PROPERTY_IDS)[number];
export type SpecialId = (typeof SPECIAL_IDS)[number];
export type RuneId = ElementId | FormId | BehaviorId | PropertyId | SpecialId;

export const ALL_RUNE_IDS: readonly RuneId[] = [
  ...ELEMENT_IDS,
  ...FORM_IDS,
  ...BEHAVIOR_IDS,
  ...PROPERTY_IDS,
  ...SPECIAL_IDS,
];

/** Hard limit from the product spec: a spell is 1–3 runes. */
export const MAX_RUNES = 3;
export const MIN_RUNES = 1;

/** Unlock conditions are *data*: the discovery engine evaluates them. */
export type UnlockTrigger =
  | { kind: 'always' }
  | { kind: 'totalCasts'; atLeast: number }
  | { kind: 'stat'; stat: 'power' | 'radius' | 'duration' | 'speed' | 'stability'; atLeast: number }
  | { kind: 'statusesSeen'; atLeast: number }
  | { kind: 'archetypesSeen'; atLeast: number }
  | { kind: 'elementsSeen'; atLeast: number }
  | { kind: 'runeCount'; atLeast: number }
  | { kind: 'resonanceSeen'; id: ResonanceId }
  | { kind: 'savedSpells'; atLeast: number };

export interface RuneDef {
  readonly id: RuneId;
  readonly category: RuneCategory;
  readonly nameTH: string;
  readonly nameEN: string;
  /** Key into the original hand-drawn glyph set (`src/art/glyphs`). */
  readonly glyph: string;
  /** One line shown on the card. */
  readonly summaryTH: string;
  /** Paragraph shown in the detail panel. */
  readonly descriptionTH: string;
  readonly tags: readonly string[];
  /** Flavour line for the detail panel. */
  readonly loreTH: string;
  readonly unlock: UnlockTrigger;
  /** Short, plain-language hint shown on locked cards. */
  readonly hintTH: string;
}

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

export interface SpellStats {
  /** Raw destructive/healing output, 0–100. */
  power: number;
  /** Area of influence, 0–100. */
  radius: number;
  /** How long the effect persists, 0–100. */
  duration: number;
  /** Projectile / propagation velocity, 0–100. */
  speed: number;
  /** Resistance to collapse, 0–100. */
  stability: number;
}

export type StatKey = keyof SpellStats;

/* ------------------------------------------------------------------ */
/* Archetypes — the ≥8 visually distinct effect families               */
/* ------------------------------------------------------------------ */

export const ARCHETYPE_IDS = [
  'ember_orb',
  'lance_beam',
  'frost_wave',
  'ward_shield',
  'sigil_ring',
  'thorn_spike',
  'chain_arc',
  'orbit_swarm',
  'seeker_volley',
  'vortex_field',
  'temporal_field',
  'resonant_chorus',
  'rupture_burst',
] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];

export interface ArchetypeDef {
  readonly id: ArchetypeId;
  readonly nameTH: string;
  readonly nameEN: string;
  readonly blurbTH: string;
}

/* ------------------------------------------------------------------ */
/* Statuses                                                            */
/* ------------------------------------------------------------------ */

export const STATUS_IDS = [
  'burning',
  'wet',
  'frozen',
  'shocked',
  'chilled',
  'melted',
  'slick',
  'crumbling',
  'slowed',
  'displaced',
  'dispelled',
  'transmuted',
  'ignited',
  'shielded',
] as const;
export type TargetStatus = (typeof STATUS_IDS)[number];

export interface StatusDef {
  readonly id: TargetStatus;
  readonly nameTH: string;
  readonly tone: string;
  readonly blurbTH: string;
}

/* ------------------------------------------------------------------ */
/* Targets                                                             */
/* ------------------------------------------------------------------ */

export const MATERIALS = ['straw', 'wood', 'stone', 'water', 'ice', 'iron', 'aether'] as const;
export type MaterialId = (typeof MATERIALS)[number];

export const TARGET_IDS = [
  'training_dummy',
  'oak_post',
  'granite_slab',
  'water_basin',
  'frost_block',
  'iron_anvil',
] as const;
export type TargetId = (typeof TARGET_IDS)[number];

export interface TargetDef {
  readonly id: TargetId;
  readonly nameTH: string;
  readonly nameEN: string;
  readonly material: MaterialId;
  readonly blurbTH: string;
  /** Statuses the target starts with. */
  readonly baseStatuses: readonly TargetStatus[];
}

/* ------------------------------------------------------------------ */
/* VFX profile — the renderer consumes only this                      */
/* ------------------------------------------------------------------ */

export interface VfxPalette {
  readonly core: string;
  readonly glow: string;
  readonly trail: string;
  readonly accent: string;
  readonly ground: string;
}

export interface VfxProfile {
  readonly archetype: ArchetypeId;
  readonly element: ElementId;
  readonly secondaryElement: ElementId | null;
  readonly palette: VfxPalette;
  /** 0–1, drives bloom size and particle count. */
  readonly intensity: number;
  /** 0–1, drives attack-area footprint. */
  readonly scale: number;
  /** 0–1, drives travel time. */
  readonly velocity: number;
  /** How many discrete projectiles / satellites / pulses. */
  readonly count: number;
  readonly hasTrail: boolean;
  readonly hasShockwave: boolean;
  readonly hasAura: boolean;
  readonly hasDebris: boolean;
  readonly statuses: readonly TargetStatus[];
  /** Cosmetic-only randomness. Never changes stats. */
  readonly seed: number;
}

/* ------------------------------------------------------------------ */
/* Reason codes                                                        */
/* ------------------------------------------------------------------ */

export const FAILURE_CODES = [
  'EMPTY',
  'TOO_MANY_RUNES',
  'UNKNOWN_RUNE',
  'LOCKED_RUNE',
  'NO_ESSENCE',
  'NO_MANIFESTATION',
  'ELEMENTAL_DISCORD',
  'VOID_CONSUMPTION',
  'TEMPORAL_LOOP',
  'MIRROR_FEEDBACK',
  'UNSTABLE_COLLAPSE',
] as const;
export type FailureCode = (typeof FAILURE_CODES)[number];

export interface SpellFailure {
  readonly code: FailureCode;
  /** Player-facing Thai explanation of *why* it failed. */
  readonly messageTH: string;
  /** What the player could try instead. */
  readonly hintTH: string;
  /** Rune ids that caused the conflict, for highlighting. */
  readonly involved: readonly RuneId[];
}

/* ------------------------------------------------------------------ */
/* Resonance & special combos                                          */
/* ------------------------------------------------------------------ */

export type ResonanceId =
  | 'duet'
  | 'chorus'
  | 'elemental_trinity'
  | 'form_trinity'
  | 'ember_gale'
  | 'storm_conduit'
  | 'rime_gale'
  | 'magma_core'
  | 'tidal_frost'
  | 'fulminant_earth';

export interface ResonanceResult {
  readonly id: ResonanceId;
  readonly level: 1 | 2 | 3;
  readonly nameTH: string;
  readonly noteTH: string;
}

export type ComboId =
  | 'steam_veil'
  | 'storm_cascade'
  | 'wildfire_bloom'
  | 'echoing_hour'
  | 'hollow_mirror'
  | 'orbital_well'
  | 'alchemical_clay'
  | 'frozen_moment'
  | 'gravity_lance'
  | 'mirrored_wave';

export interface ComboResult {
  readonly id: ComboId;
  readonly nameTH: string;
  readonly noteTH: string;
}

/* ------------------------------------------------------------------ */
/* Result                                                              */
/* ------------------------------------------------------------------ */

export interface StatContribution {
  readonly runeId: RuneId;
  readonly slot: number;
  readonly labelTH: string;
  readonly deltas: Partial<SpellStats>;
}

export interface SpellSuccess {
  readonly ok: true;
  readonly status: 'success';
  /** Deterministic identity of the ordered rune list, e.g. `fire>orb>burst`. */
  readonly canonicalId: string;
  readonly nameTH: string;
  readonly nameEN: string;
  readonly element: ElementId;
  readonly secondaryElement: ElementId | null;
  readonly form: FormId;
  readonly archetype: ArchetypeId;
  readonly stats: SpellStats;
  readonly statuses: readonly TargetStatus[];
  readonly tags: readonly string[];
  readonly resonance: ResonanceResult | null;
  readonly combo: ComboResult | null;
  readonly vfx: VfxProfile;
  readonly contributions: readonly StatContribution[];
  readonly seed: number;
  readonly engineVersion: string;
}

export interface SpellFailureResult {
  readonly ok: false;
  readonly status: 'failure';
  readonly canonicalId: string;
  readonly failure: SpellFailure;
  readonly runes: readonly RuneId[];
  readonly seed: number;
  readonly engineVersion: string;
}

export type SpellResult = SpellSuccess | SpellFailureResult;

/* ------------------------------------------------------------------ */
/* Discovery                                                           */
/* ------------------------------------------------------------------ */

export interface DiscoveryState {
  totalCasts: number;
  savedSpells: number;
  statBest: Record<StatKey, number>;
  statusesSeen: TargetStatus[];
  archetypesSeen: ArchetypeId[];
  elementsSeen: ElementId[];
  resonancesSeen: ResonanceId[];
  runesUsed: RuneId[];
  maxRuneCount: number;
}
