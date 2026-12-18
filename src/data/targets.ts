import type { ElementId, MaterialId, TargetDef, TargetId, TargetStatus } from '../engine/types';

export const TARGETS: readonly TargetDef[] = [
  {
    id: 'training_dummy',
    nameTH: 'หุ่นฝึกฟาง',
    nameEN: 'Straw Effigy',
    material: 'straw',
    blurbTH: 'หุ่นฟางมาตรฐานสำหรับฝึกคาถาใหม่ ไม่มีอะไรต้องกลัว',
    baseStatuses: [],
  },
  {
    id: 'oak_post',
    nameTH: 'เสาไม้โกงกาง',
    nameEN: 'Mangrove Post',
    material: 'wood',
    blurbTH: 'ไม้เนื้อแน่นที่ติดไฟได้ดีและเก็บความชื้นไว้',
    baseStatuses: [],
  },
  {
    id: 'granite_slab',
    nameTH: 'แผ่นหินแกรนิต',
    nameEN: 'Granite Slab',
    material: 'stone',
    blurbTH: 'หินหนาหนัก ต้านทานเพลิงได้ดีแต่แตกร้าวด้วยแรงสั่น',
    baseStatuses: [],
  },
  {
    id: 'water_basin',
    nameTH: 'อ่างน้ำ',
    nameEN: 'Water Basin',
    material: 'water',
    blurbTH: 'อ่างน้ำนิ่งที่นำไฟฟ้าได้ดีและกลายเป็นน้ำแข็งได้ง่าย',
    baseStatuses: ['wet'],
  },
  {
    id: 'frost_block',
    nameTH: 'ก้อนน้ำแข็ง',
    nameEN: 'Frost Block',
    material: 'ice',
    blurbTH: 'น้ำแข็งหนาเย็นเจี๊ยบ ละลายได้ด้วยเพลิงเท่านั้น',
    baseStatuses: ['chilled'],
  },
  {
    id: 'iron_anvil',
    nameTH: 'ทั่งเหล็ก',
    nameEN: 'Iron Anvil',
    material: 'iron',
    blurbTH: 'โลหะหนักที่นำไฟฟ้าและนำความร้อนได้ดี',
    baseStatuses: [],
  },
];

export const TARGET_BY_ID: Readonly<Record<TargetId, TargetDef>> = Object.fromEntries(
  TARGETS.map((t) => [t.id, t]),
) as Record<TargetId, TargetDef>;

/* ------------------------------------------------------------------ */
/* Deterministic elemental reactions                                    */
/* ------------------------------------------------------------------ */

export interface MaterialReaction {
  readonly element: ElementId;
  readonly material: MaterialId;
  readonly adds: readonly TargetStatus[];
  readonly removes: readonly TargetStatus[];
  readonly powerMult: number;
  readonly labelTH: string;
  readonly noteTH: string;
}

/**
 * What a spell element does to a material. Order does not matter: the
 * resolver looks up at most one entry per (element, material) pair.
 */
export const MATERIAL_REACTIONS: readonly MaterialReaction[] = [
  {
    element: 'fire',
    material: 'straw',
    adds: ['burning', 'ignited'],
    removes: [],
    powerMult: 1.25,
    labelTH: 'ฟางติดไฟทันที',
    noteTH: 'เชื้อเพลิงแห้งติดเพลิงเร็วและลุกลาม',
  },
  {
    element: 'fire',
    material: 'wood',
    adds: ['burning', 'ignited'],
    removes: ['wet'],
    powerMult: 1.15,
    labelTH: 'ไม้ถูกเผา',
    noteTH: 'ไม้แห้งติดไฟและลามไปตามเนื้อไม้',
  },
  {
    element: 'fire',
    material: 'water',
    adds: ['melted'],
    removes: ['wet', 'frozen'],
    powerMult: 0.7,
    labelTH: 'น้ำกลายเป็นไอ',
    noteTH: 'เพลิงระเหยน้ำจนหมด อานุภาพลดลงแต่กวาดสถานะเย็นออก',
  },
  {
    element: 'fire',
    material: 'ice',
    adds: ['melted'],
    removes: ['frozen', 'chilled'],
    powerMult: 1.1,
    labelTH: 'น้ำแข็งละลาย',
    noteTH: 'ความร้อนละลายน้ำแข็งจนหมดรูป',
  },
  {
    element: 'fire',
    material: 'stone',
    adds: [],
    removes: [],
    powerMult: 0.75,
    labelTH: 'หินต้านเพลิง',
    noteTH: 'หินไม่ติดไฟ แต่ร้อนจนแตกร้าวได้ช้า ๆ',
  },
  {
    element: 'fire',
    material: 'iron',
    adds: ['burning'],
    removes: [],
    powerMult: 1.05,
    labelTH: 'เหล็กร้อนแดง',
    noteTH: 'โลหะนำความร้อนและคงความร้อนไว้นาน',
  },

  {
    element: 'water',
    material: 'wood',
    adds: ['wet'],
    removes: ['burning'],
    powerMult: 0.85,
    labelTH: 'ไม้เปียกชุ่ม',
    noteTH: 'น้ำซึมเข้าเนื้อไม้และดับไฟที่ติดอยู่',
  },
  {
    element: 'water',
    material: 'stone',
    adds: ['slick'],
    removes: [],
    powerMult: 0.6,
    labelTH: 'หินลื่น',
    noteTH: 'น้ำเคลือบผิวหินจนยึดเกาะไม่ได้',
  },
  {
    element: 'water',
    material: 'straw',
    adds: ['wet'],
    removes: ['burning', 'ignited'],
    powerMult: 0.8,
    labelTH: 'ฟางชุ่มน้ำ',
    noteTH: 'ฟางดูดน้ำจนหมดโอกาสติดไฟ',
  },
  {
    element: 'water',
    material: 'iron',
    adds: ['slick'],
    removes: [],
    powerMult: 0.7,
    labelTH: 'เหล็กเป็นสนิม',
    noteTH: 'ความชื้นกัดกร่อนโลหะอย่างช้า ๆ',
  },

  {
    element: 'ice',
    material: 'water',
    adds: ['frozen'],
    removes: ['wet'],
    powerMult: 1.3,
    labelTH: 'น้ำกลายเป็นน้ำแข็ง',
    noteTH: 'อ่างน้ำทั้งอ่างแข็งตัวในพริบตา',
  },
  {
    element: 'ice',
    material: 'wood',
    adds: ['chilled'],
    removes: [],
    powerMult: 0.9,
    labelTH: 'ไม้เย็นจัด',
    noteTH: 'ความชื้นในเนื้อไม้แข็งตัวจนเนื้อไม้ปริ',
  },
  {
    element: 'ice',
    material: 'ice',
    adds: ['frozen'],
    removes: [],
    powerMult: 1.2,
    labelTH: 'น้ำแข็งหนาตัว',
    noteTH: 'น้ำแข็งเดิมรับความเย็นเพิ่มและแข็งขึ้นอีกชั้น',
  },
  {
    element: 'ice',
    material: 'iron',
    adds: ['chilled'],
    removes: [],
    powerMult: 1.0,
    labelTH: 'เหล็กเย็นเจี๊ยบ',
    noteTH: 'โลหะเย็นจนหดตัวและเปราะ',
  },
  {
    element: 'ice',
    material: 'stone',
    adds: ['chilled'],
    removes: [],
    powerMult: 0.8,
    labelTH: 'หินเย็น',
    noteTH: 'หินไม่แตกง่ายด้วยความเย็นเพียงอย่างเดียว',
  },

  {
    element: 'lightning',
    material: 'iron',
    adds: ['shocked'],
    removes: [],
    powerMult: 1.35,
    labelTH: 'โลหะนำไฟฟ้า',
    noteTH: 'กระแสไฟฟ้าวิ่งผ่านทั่งเหล็กทั้งก้อน',
  },
  {
    element: 'lightning',
    material: 'water',
    adds: ['shocked'],
    removes: [],
    powerMult: 1.4,
    labelTH: 'น้ำนำกระแส',
    noteTH: 'ไฟฟ้าแพร่กระจายทั่วอ่างน้ำในทันที',
  },
  {
    element: 'lightning',
    material: 'stone',
    adds: ['crumbling'],
    removes: [],
    powerMult: 0.95,
    labelTH: 'หินแตกร้าว',
    noteTH: 'แรงสั่นสะเทือนทำให้หินแตกเป็นแนว',
  },
  {
    element: 'lightning',
    material: 'wood',
    adds: ['burning'],
    removes: [],
    powerMult: 1.1,
    labelTH: 'ไม้ถูกเผาเป็นทาง',
    noteTH: 'สายฟ้าเผาเนื้อไม้เป็นแนวยาว',
  },
  {
    element: 'lightning',
    material: 'ice',
    adds: ['shocked'],
    removes: [],
    powerMult: 1.05,
    labelTH: 'น้ำแข็งส่งกระแส',
    noteTH: 'ผลึกน้ำแข็งนำไฟฟ้าตามรอยแตก',
  },

  {
    element: 'wind',
    material: 'straw',
    adds: ['displaced'],
    removes: [],
    powerMult: 1.15,
    labelTH: 'ฟางปลิว',
    noteTH: 'ลมพัดฟางกระจายออกจากกัน',
  },
  {
    element: 'wind',
    material: 'wood',
    adds: [],
    removes: [],
    powerMult: 0.85,
    labelTH: 'ลมกัดเนื้อไม้',
    noteTH: 'ลมกัดผิวไม้ทีละน้อย',
  },
  {
    element: 'wind',
    material: 'stone',
    adds: [],
    removes: [],
    powerMult: 0.6,
    labelTH: 'ลมไม่สะเทือนหิน',
    noteTH: 'หินหนักเกินกว่าลมจะขยับ',
  },
  {
    element: 'wind',
    material: 'water',
    adds: ['displaced'],
    removes: [],
    powerMult: 0.7,
    labelTH: 'น้ำกระเพื่อม',
    noteTH: 'ลมกวาดผิวน้ำจนเกิดระลอก',
  },
  {
    element: 'wind',
    material: 'ice',
    adds: ['chilled'],
    removes: [],
    powerMult: 0.9,
    labelTH: 'ลมหนาว',
    noteTH: 'ลมเย็นพัดพาความหนาวไปทั่ว',
  },

  {
    element: 'earth',
    material: 'stone',
    adds: ['crumbling'],
    removes: [],
    powerMult: 1.3,
    labelTH: 'หินแตกออก',
    noteTH: 'แรงสั่นสะเทือนปฐพีทำให้หินร่วงเป็นเสี่ยง',
  },
  {
    element: 'earth',
    material: 'wood',
    adds: ['crumbling'],
    removes: [],
    powerMult: 1.1,
    labelTH: 'ไม้ปริแตก',
    noteTH: 'แรงจากพื้นดินทำให้เนื้อไม้แตกระแหง',
  },
  {
    element: 'earth',
    material: 'iron',
    adds: [],
    removes: [],
    powerMult: 0.9,
    labelTH: 'โลหะสั่นสะเทือน',
    noteTH: 'ทั่งเหล็กดูดซับแรงกระแทกไว้ได้',
  },
  {
    element: 'earth',
    material: 'water',
    adds: ['slick'],
    removes: [],
    powerMult: 0.8,
    labelTH: 'ดินถล่มใต้น้ำ',
    noteTH: 'โคลนขุ่นทำให้น้ำข้นและลื่น',
  },
  {
    element: 'earth',
    material: 'straw',
    adds: ['crumbling'],
    removes: [],
    powerMult: 1.0,
    labelTH: 'ฟางถล่ม',
    noteTH: 'ฟางที่ถูกอัดแน่นพังลงมา',
  },
];

/**
 * Reactions that depend on a status the target *already* has.
 * This is what makes repeated casts feel intelligent.
 */
export interface StatusReaction {
  readonly status: TargetStatus;
  readonly element: ElementId;
  readonly adds: readonly TargetStatus[];
  readonly removes: readonly TargetStatus[];
  readonly powerMult: number;
  readonly labelTH: string;
  readonly noteTH: string;
}

export const STATUS_REACTIONS: readonly StatusReaction[] = [
  {
    status: 'wet',
    element: 'lightning',
    adds: ['shocked'],
    removes: [],
    powerMult: 1.5,
    labelTH: 'ช็อตผ่านน้ำ',
    noteTH: 'เปียกน้ำนำไฟฟ้า อานุภาพพุ่งขึ้นครึ่งเท่า',
  },
  {
    status: 'wet',
    element: 'ice',
    adds: ['frozen'],
    removes: ['wet'],
    powerMult: 1.25,
    labelTH: 'แช่แข็งจากของเหลว',
    noteTH: 'ความเย็นจับตัวน้ำบนเป้าเป็นน้ำแข็งในทันที',
  },
  {
    status: 'frozen',
    element: 'fire',
    adds: ['melted'],
    removes: ['frozen'],
    powerMult: 1.2,
    labelTH: 'ละลายจากภายใน',
    noteTH: 'เพลิงเจาะน้ำแข็งแล้วระเหยจนแตกระเบิด',
  },
  {
    status: 'burning',
    element: 'wind',
    adds: ['ignited'],
    removes: [],
    powerMult: 1.3,
    labelTH: 'ลมพัดไฟลาม',
    noteTH: 'ลมเปลี่ยนกองเพลิงให้กลายเป็นไฟลามทุ่ง',
  },
  {
    status: 'chilled',
    element: 'water',
    adds: ['frozen'],
    removes: ['chilled'],
    powerMult: 1.2,
    labelTH: 'เย็นจนแข็ง',
    noteTH: 'ความชื้นจากคาถาน้ำกลายเป็นเกล็ดน้ำแข็ง',
  },
  {
    status: 'shocked',
    element: 'earth',
    adds: ['crumbling'],
    removes: [],
    powerMult: 1.25,
    labelTH: 'สั่นสะเทือนซ้อนกระแส',
    noteTH: 'แรงสั่นจากไฟฟ้าซ้ำเติมให้โครงสร้างแตกลึกขึ้น',
  },
  {
    status: 'slick',
    element: 'wind',
    adds: ['displaced'],
    removes: ['slick'],
    powerMult: 1.15,
    labelTH: 'ลื่นจนลอย',
    noteTH: 'ผิวที่ลื่นทำให้แรงลมพาเป้าไปได้ไกลขึ้น',
  },
  {
    status: 'ignited',
    element: 'fire',
    adds: ['burning'],
    removes: ['ignited'],
    powerMult: 1.35,
    labelTH: 'เชื้อเพลิงประทุ',
    noteTH: 'เชื้อเพลิงที่มีอยู่แล้วติดพร้อมกันทั้งหมด',
  },
];

export function findMaterialReaction(
  element: ElementId,
  material: MaterialId,
): MaterialReaction | undefined {
  return MATERIAL_REACTIONS.find((r) => r.element === element && r.material === material);
}

export function findStatusReactions(
  element: ElementId,
  statuses: readonly TargetStatus[],
): readonly StatusReaction[] {
  return STATUS_REACTIONS.filter((r) => r.element === element && statuses.includes(r.status));
}
