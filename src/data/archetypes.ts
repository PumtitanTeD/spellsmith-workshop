import type { ArchetypeDef, ArchetypeId } from '../engine/types';

/**
 * Effect families. Each one has its own Canvas renderer in `src/fx/`, so
 * "different archetype" always means "visibly different spell".
 */
export const ARCHETYPES: Readonly<Record<ArchetypeId, ArchetypeDef>> = {
  ember_orb: {
    id: 'ember_orb',
    nameTH: 'ลูกแก้วเวท',
    nameEN: 'Ember Orb',
    blurbTH: 'รวมพลังเป็นก้อนกลม ลอยเข้าหาเป้าแล้วแตกออก',
  },
  lance_beam: {
    id: 'lance_beam',
    nameTH: 'หอกแสง',
    nameEN: 'Lance Beam',
    blurbTH: 'ยิงเป็นลำตรง เจาะทะลุทุกอย่างในแนวเส้น',
  },
  frost_wave: {
    id: 'frost_wave',
    nameTH: 'คลื่นกลิ้ง',
    nameEN: 'Rolling Wave',
    blurbTH: 'ม้วนออกเป็นหน้าคลื่น กวาดทั้งพื้นไปข้างหน้า',
  },
  ward_shield: {
    id: 'ward_shield',
    nameTH: 'ปราการเวท',
    nameEN: 'Warded Bulwark',
    blurbTH: 'ก่อโดมหรือผนังพลังที่คงอยู่แทนการทำลาย',
  },
  sigil_ring: {
    id: 'sigil_ring',
    nameTH: 'วงจักรบริกรรม',
    nameEN: 'Sigil Ring',
    blurbTH: 'กางวงเวทเป็นวงแหวนล้อมเป้าหมาย',
  },
  thorn_spike: {
    id: 'thorn_spike',
    nameTH: 'หนามผุด',
    nameEN: 'Thorn Eruption',
    blurbTH: 'งอกหนามแหลมขึ้นจากพื้นเป็นวง',
  },
  chain_arc: {
    id: 'chain_arc',
    nameTH: 'สายโซ่สายฟ้า',
    nameEN: 'Chain Arc',
    blurbTH: 'กระโดดจากเป้าหนึ่งไปอีกเป้าเป็นเส้นสาย',
  },
  orbit_swarm: {
    id: 'orbit_swarm',
    nameTH: 'บริวารโคจร',
    nameEN: 'Orbit Swarm',
    blurbTH: 'ปล่อยดวงเวทลอยวนรอบจุดศูนย์กลาง',
  },
  seeker_volley: {
    id: 'seeker_volley',
    nameTH: 'ฝูงตามรอย',
    nameEN: 'Seeker Volley',
    blurbTH: 'ปล่อยชิ้นเวทหลายลูกที่หันเหเข้าหาเป้าเอง',
  },
  vortex_field: {
    id: 'vortex_field',
    nameTH: 'หลุมบิดพื้นที่',
    nameEN: 'Vortex Field',
    blurbTH: 'บิดพื้นที่รอบเป้าให้ทุกอย่างถูกดูดเข้าศูนย์กลาง',
  },
  temporal_field: {
    id: 'temporal_field',
    nameTH: 'เขตหยุดเวลา',
    nameEN: 'Temporal Field',
    blurbTH: 'กางเขตที่เวลาข้างในไหลช้ากว่าข้างนอก',
  },
  resonant_chorus: {
    id: 'resonant_chorus',
    nameTH: 'คณะประสานเสียง',
    nameEN: 'Resonant Chorus',
    blurbTH: 'ปล่อยระลอกซ้ำเป็นชุดจากการสั่นพ้องของรูน',
  },
  rupture_burst: {
    id: 'rupture_burst',
    nameTH: 'ประทุแตก',
    nameEN: 'Rupture Burst',
    blurbTH: 'ระเบิดเป็นวงกว้างทันทีที่ถึงเป้า',
  },
};

export const ARCHETYPE_LIST = Object.values(ARCHETYPES);
