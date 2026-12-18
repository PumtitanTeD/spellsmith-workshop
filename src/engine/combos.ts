import type {
  BehaviorId,
  ComboId,
  ComboResult,
  ElementId,
  FormId,
  PropertyId,
  SpecialId,
  TargetStatus,
} from './types';

export interface ComboContext {
  readonly elements: ReadonlySet<ElementId>;
  readonly forms: ReadonlySet<FormId>;
  readonly behaviors: ReadonlySet<BehaviorId>;
  readonly properties: ReadonlySet<PropertyId>;
  readonly specials: ReadonlySet<SpecialId>;
  readonly runeCount: number;
}

export interface ComboMods {
  readonly power?: number;
  readonly radius?: number;
  readonly duration?: number;
  readonly speed?: number;
  readonly stability?: number;
  readonly statuses?: readonly TargetStatus[];
  readonly count?: number;
  readonly tags?: readonly string[];
}

interface ComboRule {
  readonly id: ComboId;
  readonly nameTH: string;
  readonly noteTH: string;
  readonly match: (ctx: ComboContext) => boolean;
  readonly mods: ComboMods;
}

const has = <T>(set: ReadonlySet<T>, value: T): boolean => set.has(value);

/**
 * Special interactions. First match wins, so the list is ordered from most
 * specific (three-rune rituals) to least specific (two-rune affinity).
 */
const COMBO_RULES: readonly ComboRule[] = [
  {
    id: 'storm_cascade',
    nameTH: 'พายุต่อเนื่อง',
    noteTH: 'น้ำ+อสนี+สืบเนื่อง เกิดพายุที่กระโดดข้ามเป้าเป็นทอด ๆ',
    match: (c) => has(c.elements, 'water') && has(c.elements, 'lightning') && has(c.behaviors, 'chain'),
    mods: { power: 1.2, speed: 1.1, statuses: ['shocked', 'wet'], count: 4, tags: ['storm'] },
  },
  {
    id: 'wildfire_bloom',
    nameTH: 'ไฟป่าบาน',
    noteTH: 'เพลิง+วายุ+ประทุ เปลวไฟกระจายเป็นวงกว้างรอบเป้า',
    match: (c) => has(c.elements, 'fire') && has(c.elements, 'wind') && has(c.behaviors, 'burst'),
    mods: { power: 1.15, radius: 1.35, statuses: ['burning', 'ignited'], tags: ['bloom'] },
  },
  {
    id: 'echoing_hour',
    nameTH: 'ชั่วยามสะท้อน',
    noteTH: 'กาล+สะท้อนเสียง เวลาในวงเวทซ้ำรอบตัวเองอีกครั้ง',
    match: (c) => has(c.specials, 'time') && has(c.specials, 'echo'),
    mods: { duration: 1.4, statuses: ['slowed'], count: 2, tags: ['chrono'] },
  },
  {
    id: 'hollow_mirror',
    nameTH: 'กระจกกลวง',
    noteTH: 'เงา+สุญญากาศ สร้างช่องว่างที่สะท้อนตัวเองไม่รู้จบ — ทรงพลังแต่อันตราย',
    match: (c) => has(c.specials, 'mirror') && has(c.specials, 'void'),
    mods: { power: 1.55, stability: 0.85, statuses: ['dispelled', 'displaced'], count: 2, tags: ['forbidden'] },
  },
  {
    id: 'frozen_moment',
    nameTH: 'ชั่วขณะหยุดนิ่ง',
    noteTH: 'เหมันต์+กาล ตรึงเป้าไว้กลางอากาศเหมือนหยุดเวลา',
    match: (c) => has(c.elements, 'ice') && has(c.specials, 'time'),
    mods: { duration: 1.45, statuses: ['frozen', 'slowed'], tags: ['freeze'] },
  },
  {
    id: 'orbital_well',
    nameTH: 'บ่อโคจร',
    noteTH: 'ถ่วงดึง+โคจร เกิดบ่อแรงดึงที่หมุนรอบตัวเอง',
    match: (c) => has(c.specials, 'gravity') && has(c.behaviors, 'orbit'),
    mods: { radius: 1.3, duration: 1.3, statuses: ['displaced'], tags: ['vortex'] },
  },
  {
    id: 'alchemical_clay',
    nameTH: 'ดินแปรธาตุ',
    noteTH: 'ปฐพี+แปรธาตุ เปลี่ยนพื้นดินทั้งผืนให้กลายเป็นวัสดุใหม่',
    match: (c) => has(c.elements, 'earth') && has(c.specials, 'transmute'),
    mods: { power: 1.1, radius: 1.25, statuses: ['transmuted', 'crumbling'], tags: ['alchemy'] },
  },
  {
    id: 'gravity_lance',
    nameTH: 'หอกถ่วง',
    noteTH: 'ถ่วงดึง+รัศมี ลำแสงที่บิดพื้นที่ตามแนวการยิง',
    match: (c) => has(c.specials, 'gravity') && has(c.forms, 'beam'),
    mods: { power: 1.2, speed: 1.15, statuses: ['displaced'], tags: ['pierce'] },
  },
  {
    id: 'mirrored_wave',
    nameTH: 'ระลอกคู่',
    noteTH: 'เงา+ระลอก ปล่อยคลื่นซ้อนกันสองชั้นจนกวาดพื้นที่ทั้งแนว',
    match: (c) => has(c.specials, 'mirror') && has(c.forms, 'wave'),
    mods: { radius: 1.3, statuses: ['wet'], count: 2, tags: ['duplicate'] },
  },
  {
    id: 'steam_veil',
    nameTH: 'ม่านไอน้ำ',
    noteTH: 'เพลิง+วารี ต้านกันจนกลายเป็นไอน้ำร้อนที่ปกคลุมพื้นที่',
    match: (c) => has(c.elements, 'fire') && has(c.elements, 'water'),
    mods: { radius: 1.2, power: 0.9, statuses: ['melted', 'wet'], tags: ['steam'] },
  },
];

export interface ComboOutcome {
  readonly result: ComboResult | null;
  readonly mods: ComboStats;
}

export interface ComboStats {
  power: number;
  radius: number;
  duration: number;
  speed: number;
  stability: number;
  statuses: readonly TargetStatus[];
  count: number;
  tags: readonly string[];
}

const NO_COMBO_STATS: ComboStats = {
  power: 1,
  radius: 1,
  duration: 1,
  speed: 1,
  stability: 1,
  statuses: [],
  count: 0,
  tags: [],
};

export function detectCombo(ctx: ComboContext): ComboOutcome {
  for (const rule of COMBO_RULES) {
    if (!rule.match(ctx)) continue;
    return {
      result: { id: rule.id, nameTH: rule.nameTH, noteTH: rule.noteTH },
      mods: {
        power: rule.mods.power ?? 1,
        radius: rule.mods.radius ?? 1,
        duration: rule.mods.duration ?? 1,
        speed: rule.mods.speed ?? 1,
        stability: rule.mods.stability ?? 1,
        statuses: rule.mods.statuses ?? [],
        count: rule.mods.count ?? 0,
        tags: rule.mods.tags ?? [],
      },
    };
  }
  return { result: null, mods: NO_COMBO_STATS };
}

export const COMBO_IDS: readonly ComboId[] = COMBO_RULES.map((r) => r.id);

/** Runes each combo requires — used by the in-game combo codex. */
export const COMBO_HINTS: Readonly<Record<ComboId, readonly string[]>> = {
  storm_cascade: ['water', 'lightning', 'chain'],
  wildfire_bloom: ['fire', 'wind', 'burst'],
  echoing_hour: ['time', 'echo'],
  hollow_mirror: ['mirror', 'void'],
  frozen_moment: ['ice', 'time'],
  orbital_well: ['gravity', 'orbit'],
  alchemical_clay: ['earth', 'transmute'],
  gravity_lance: ['gravity', 'beam'],
  mirrored_wave: ['mirror', 'wave'],
  steam_veil: ['fire', 'water'],
};

export const COMBO_NAMES: Readonly<Record<ComboId, string>> = Object.fromEntries(
  COMBO_RULES.map((r) => [r.id, r.nameTH]),
) as Record<ComboId, string>;
