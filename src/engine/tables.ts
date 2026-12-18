import type {
  BehaviorId,
  ElementId,
  FormId,
  PropertyId,
  RuneCategory,
  SpecialId,
  SpellStats,
  TargetStatus,
} from './types';

export const STAT_MIN = 1;
export const STAT_MAX = 100;

/** Stats floor added by the "essence" step so nothing ever reads as 0. */
export const BASE_FLOOR = 6;

export interface ElementProfile {
  readonly base: SpellStats;
  readonly statuses: readonly TargetStatus[];
  readonly wordTH: string;
  readonly wordEN: string;
}

export const ELEMENT_PROFILES: Readonly<Record<ElementId, ElementProfile>> = {
  fire: {
    base: { power: 62, radius: 42, duration: 46, speed: 58, stability: 55 },
    statuses: ['burning', 'ignited'],
    wordTH: 'เพลิง',
    wordEN: 'Ember',
  },
  water: {
    base: { power: 46, radius: 58, duration: 58, speed: 52, stability: 68 },
    statuses: ['wet'],
    wordTH: 'วารี',
    wordEN: 'Tide',
  },
  ice: {
    base: { power: 55, radius: 45, duration: 62, speed: 46, stability: 62 },
    statuses: ['chilled'],
    wordTH: 'เหมันต์',
    wordEN: 'Rime',
  },
  lightning: {
    base: { power: 72, radius: 38, duration: 40, speed: 84, stability: 40 },
    statuses: ['shocked'],
    wordTH: 'อสนี',
    wordEN: 'Volt',
  },
  wind: {
    base: { power: 38, radius: 62, duration: 50, speed: 78, stability: 64 },
    statuses: ['displaced'],
    wordTH: 'วายุ',
    wordEN: 'Gale',
  },
  earth: {
    base: { power: 60, radius: 50, duration: 68, speed: 34, stability: 84 },
    statuses: ['crumbling'],
    wordTH: 'ปฐพี',
    wordEN: 'Terra',
  },
};

export type StatMultipliers = Partial<Record<keyof SpellStats, number>>;

export interface FormProfile {
  readonly mult: StatMultipliers;
  readonly wordTH: string;
  readonly wordEN: string;
  readonly statuses?: readonly TargetStatus[];
  readonly tags: readonly string[];
}

export const FORM_PROFILES: Readonly<Record<FormId, FormProfile>> = {
  orb: {
    mult: { power: 1.15, radius: 0.9, speed: 0.95 },
    wordTH: 'ดวง',
    wordEN: 'Orb',
    tags: ['single-target'],
  },
  beam: {
    mult: { power: 1.05, radius: 0.72, speed: 1.3, duration: 0.82 },
    wordTH: 'รัศมี',
    wordEN: 'Beam',
    tags: ['line', 'fast'],
  },
  wave: {
    mult: { power: 0.9, radius: 1.35, speed: 0.82, duration: 1.08 },
    wordTH: 'ระลอก',
    wordEN: 'Wave',
    tags: ['area', 'sweep'],
  },
  shield: {
    mult: { power: 0.55, radius: 1.0, speed: 0.42, duration: 1.55 },
    wordTH: 'ปราการ',
    wordEN: 'Ward',
    statuses: ['shielded'],
    tags: ['defense', 'linger'],
  },
  ring: {
    mult: { power: 0.78, radius: 1.25, duration: 1.12, speed: 0.62 },
    wordTH: 'จักร',
    wordEN: 'Sigil',
    tags: ['area', 'encircle'],
  },
  spike: {
    mult: { power: 1.22, radius: 0.85, speed: 1.08, stability: 0.9 },
    wordTH: 'เข็ม',
    wordEN: 'Spire',
    tags: ['pierce', 'burst'],
  },
};

export interface BehaviorProfile {
  readonly mult: StatMultipliers;
  readonly wordTH: string;
  readonly wordEN: string;
  readonly statuses?: readonly TargetStatus[];
  readonly tags: readonly string[];
  /** Number of discrete projectiles / pulses at baseline. */
  readonly count: number;
}

export const BEHAVIOR_PROFILES: Readonly<Record<BehaviorId, BehaviorProfile>> = {
  burst: {
    mult: { power: 1.2, radius: 1.2, duration: 0.8 },
    wordTH: 'ประทุ',
    wordEN: 'Burst',
    tags: ['explosive'],
    count: 1,
  },
  chain: {
    mult: { power: 0.82, radius: 1.12, speed: 1.15 },
    wordTH: 'สืบเนื่อง',
    wordEN: 'Chain',
    tags: ['chain', 'multi-target'],
    count: 3,
  },
  orbit: {
    mult: { power: 0.9, radius: 1.1, duration: 1.4 },
    wordTH: 'โคจร',
    wordEN: 'Orbit',
    tags: ['persistent', 'surround'],
    count: 4,
  },
  pierce: {
    mult: { power: 1.02, radius: 0.8, speed: 1.25 },
    wordTH: 'ทะลวง',
    wordEN: 'Pierce',
    tags: ['pierce', 'line'],
    count: 1,
  },
  seek: {
    mult: { power: 0.95, speed: 1.08, stability: 1.06 },
    wordTH: 'ตามรอย',
    wordEN: 'Seek',
    tags: ['homing'],
    count: 2,
  },
  pulse: {
    mult: { power: 0.72, radius: 1.15, duration: 1.45 },
    wordTH: 'จังหวะ',
    wordEN: 'Pulse',
    tags: ['repeating'],
    count: 3,
  },
};

export interface PropertyProfile {
  readonly mult: StatMultipliers;
  readonly wordTH: string;
  readonly wordEN: string;
  readonly extraCount: number;
  readonly tags: readonly string[];
}

export const PROPERTY_PROFILES: Readonly<Record<PropertyId, PropertyProfile>> = {
  amplify: {
    mult: { power: 1.34, stability: 0.86 },
    wordTH: 'ทวี',
    wordEN: 'Amplified',
    extraCount: 0,
    tags: ['high-power', 'risky'],
  },
  expand: {
    mult: { radius: 1.5, power: 0.92 },
    wordTH: 'ขยาย',
    wordEN: 'Expanded',
    extraCount: 0,
    tags: ['wide'],
  },
  swift: {
    mult: { speed: 1.5, duration: 0.82 },
    wordTH: 'ฉับพลัน',
    wordEN: 'Swift',
    extraCount: 0,
    tags: ['fast'],
  },
  linger: {
    mult: { duration: 1.6, power: 0.95 },
    wordTH: 'ยืดเยื้อ',
    wordEN: 'Lingering',
    extraCount: 0,
    tags: ['persistent'],
  },
  split: {
    mult: { power: 0.76, radius: 1.1 },
    wordTH: 'แยกส่วน',
    wordEN: 'Split',
    extraCount: 2,
    tags: ['multi'],
  },
  stabilize: {
    mult: { stability: 1.26, power: 0.92 },
    wordTH: 'สถิต',
    wordEN: 'Stabilized',
    extraCount: 0,
    tags: ['stable'],
  },
};

export interface SpecialProfile {
  readonly mult: StatMultipliers;
  readonly wordTH: string;
  readonly wordEN: string;
  readonly statuses: readonly TargetStatus[];
  readonly countMultiplier: number;
  readonly tags: readonly string[];
}

export const SPECIAL_PROFILES: Readonly<Record<SpecialId, SpecialProfile>> = {
  gravity: {
    mult: { radius: 1.3, duration: 1.15 },
    wordTH: 'ถ่วงดึง',
    wordEN: 'Gravity',
    statuses: ['displaced'],
    countMultiplier: 1,
    tags: ['pull', 'area'],
  },
  time: {
    mult: { duration: 1.6, speed: 0.85 },
    wordTH: 'กาล',
    wordEN: 'Chrono',
    statuses: ['slowed'],
    countMultiplier: 1,
    tags: ['slow', 'field'],
  },
  mirror: {
    mult: { power: 0.8 },
    wordTH: 'เงา',
    wordEN: 'Mirrored',
    statuses: [],
    countMultiplier: 2,
    tags: ['duplicate'],
  },
  void: {
    mult: { power: 1.4, stability: 0.68 },
    wordTH: 'สุญญากาศ',
    wordEN: 'Void',
    statuses: ['dispelled'],
    countMultiplier: 1,
    tags: ['dispel', 'risky'],
  },
  echo: {
    mult: { duration: 1.2 },
    wordTH: 'สะท้อน',
    wordEN: 'Echoing',
    statuses: [],
    countMultiplier: 1.4,
    tags: ['repeat'],
  },
  transmute: {
    mult: { radius: 1.1 },
    wordTH: 'แปรธาตุ',
    wordEN: 'Transmuted',
    statuses: ['transmuted'],
    countMultiplier: 1,
    tags: ['transform'],
  },
};

/**
 * How strongly a rune's numbers apply, by slot index. Slot order is never
 * sorted — that is the whole point of the workbench.
 */
export const SLOT_WEIGHT: readonly number[] = [1.0, 1.12, 1.04];

/**
 * Flat positional nudges. These are what make `fire→orb→burst` and
 * `orb→fire→burst` measurably different spells.
 */
export const POSITION_BONUS: Readonly<
  Record<RuneCategory, readonly [Partial<SpellStats>, Partial<SpellStats>, Partial<SpellStats>]>
> = {
  element: [{ power: 8 }, { stability: 6 }, { power: 14, stability: -8 }],
  form: [{ stability: 8, power: -6 }, { radius: 6 }, { power: -5, radius: 7 }],
  behavior: [{ speed: -5 }, { radius: 4 }, { power: 10 }],
  property: [{ stability: 4 }, { power: 5 }, { radius: 6 }],
  special: [{ duration: 6 }, { stability: 5 }, { power: 9, stability: -6 }],
};

export const ROLE_LABEL_TH = ['ต้นกำเนิด', 'ช่องทาง', 'บทสรุป'] as const;
