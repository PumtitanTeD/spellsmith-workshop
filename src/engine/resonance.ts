import type { ElementId, ResonanceId, ResonanceResult, RuneId } from './types';
import { ELEMENT_IDS, FORM_IDS } from './types';

interface ResonanceRule {
  readonly id: ResonanceId;
  readonly nameTH: string;
  readonly noteTH: string;
  readonly level: 1 | 2 | 3;
}

const RULES: Readonly<Record<ResonanceId, ResonanceRule>> = {
  duet: {
    id: 'duet',
    nameTH: 'ประสานคู่',
    noteTH: 'รูนเดียวกันสองครั้งสั่นพ้องกัน พลังเพิ่มขึ้นชัดเจน',
    level: 2,
  },
  chorus: {
    id: 'chorus',
    nameTH: 'คณะประสานเสียง',
    noteTH: 'รูนเดียวกันสามครั้งรวมเป็นเสียงเดียวที่ดังกว่าสามเท่า',
    level: 3,
  },
  elemental_trinity: {
    id: 'elemental_trinity',
    nameTH: 'ตรีธาตุ',
    noteTH: 'สามธาตุที่ต่างกันหลอมรวมเป็นหนึ่งเดียว',
    level: 1,
  },
  form_trinity: {
    id: 'form_trinity',
    nameTH: 'ตรีรูป',
    noteTH: 'สามรูปร่างซ้อนกันจนเกิดรูปที่สี่',
    level: 1,
  },
  ember_gale: {
    id: 'ember_gale',
    nameTH: 'ลมเพลิง',
    noteTH: 'ลมพัดเพลิงให้ลุกลามกว้างและเร็วขึ้น',
    level: 1,
  },
  storm_conduit: {
    id: 'storm_conduit',
    nameTH: 'ท่อพายุ',
    noteTH: 'น้ำนำกระแสไฟฟ้าให้แรงขึ้นอย่างเห็นได้ชัด',
    level: 1,
  },
  rime_gale: {
    id: 'rime_gale',
    nameTH: 'ลมเหมันต์',
    noteTH: 'ลมเย็นพัดความหนาวไปไกลกว่าที่ควร',
    level: 1,
  },
  magma_core: {
    id: 'magma_core',
    nameTH: 'แก่นแมกมา',
    noteTH: 'ดินกับเพลิงหลอมเป็นแกนร้อนที่หนักและมั่นคง',
    level: 1,
  },
  tidal_frost: {
    id: 'tidal_frost',
    nameTH: 'ธารน้ำแข็ง',
    noteTH: 'น้ำกับความเย็นรวมกันเป็นกระแสน้ำแข็ง',
    level: 1,
  },
  fulminant_earth: {
    id: 'fulminant_earth',
    nameTH: 'ปฐพีอสนี',
    noteTH: 'ไฟฟ้าไหลผ่านดินจนพื้นแตกเป็นแนวกว้าง',
    level: 1,
  },
};

function resonance(id: ResonanceId): ResonanceResult {
  const rule = RULES[id];
  return { id: rule.id, level: rule.level, nameTH: rule.nameTH, noteTH: rule.noteTH };
}

export interface ResonanceOutcome {
  readonly result: ResonanceResult | null;
  readonly powerMult: number;
  readonly radiusMult: number;
  readonly stabilityMult: number;
  readonly durationMult: number;
}

const NONE: ResonanceOutcome = {
  result: null,
  powerMult: 1,
  radiusMult: 1,
  stabilityMult: 1,
  durationMult: 1,
};

const PAIR_RULES: ReadonlyArray<{
  elements: readonly [ElementId, ElementId];
  id: ResonanceId;
  power: number;
  radius: number;
  stability: number;
}> = [
  { elements: ['fire', 'wind'], id: 'ember_gale', power: 1.25, radius: 1.15, stability: 1.0 },
  { elements: ['water', 'lightning'], id: 'storm_conduit', power: 1.35, radius: 1.1, stability: 0.95 },
  { elements: ['ice', 'wind'], id: 'rime_gale', power: 1.1, radius: 1.25, stability: 1.05 },
  { elements: ['earth', 'fire'], id: 'magma_core', power: 1.25, radius: 1.05, stability: 1.1 },
  { elements: ['water', 'ice'], id: 'tidal_frost', power: 1.15, radius: 1.15, stability: 1.05 },
  { elements: ['earth', 'lightning'], id: 'fulminant_earth', power: 1.3, radius: 1.2, stability: 0.9 },
];

/**
 * Resonance is checked in strict priority order so the same runes always
 * produce the same label. Highest level wins.
 */
export function detectResonance(runes: readonly RuneId[]): ResonanceOutcome {
  if (runes.length === 0) return NONE;

  const counts = new Map<RuneId, number>();
  for (const rune of runes) counts.set(rune, (counts.get(rune) ?? 0) + 1);
  const maxCount = Math.max(...counts.values());

  if (maxCount >= 3) {
    return { result: resonance('chorus'), powerMult: 1.6, radiusMult: 1.2, stabilityMult: 1.15, durationMult: 1.15 };
  }
  if (maxCount === 2) {
    return { result: resonance('duet'), powerMult: 1.25, radiusMult: 1.05, stabilityMult: 1.1, durationMult: 1 };
  }

  const elements = runes.filter((r): r is ElementId => (ELEMENT_IDS as readonly string[]).includes(r));
  const uniqueElements = [...new Set(elements)];
  if (uniqueElements.length >= 3) {
    return { result: resonance('elemental_trinity'), powerMult: 1.3, radiusMult: 1.2, stabilityMult: 0.95, durationMult: 1.05 };
  }

  const forms = runes.filter((r) => (FORM_IDS as readonly string[]).includes(r));
  if (new Set(forms).size >= 3) {
    return { result: resonance('form_trinity'), powerMult: 0.95, radiusMult: 1.35, stabilityMult: 1.2, durationMult: 1.1 };
  }

  for (const pair of PAIR_RULES) {
    const [a, b] = pair.elements;
    if (uniqueElements.includes(a) && uniqueElements.includes(b)) {
      return {
        result: resonance(pair.id),
        powerMult: pair.power,
        radiusMult: pair.radius,
        stabilityMult: pair.stability,
        durationMult: 1,
      };
    }
  }

  return NONE;
}
