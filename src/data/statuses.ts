import type { StatusDef, TargetStatus } from '../engine/types';

export const STATUSES: Readonly<Record<TargetStatus, StatusDef>> = {
  burning: {
    id: 'burning',
    nameTH: 'ลุกไหม้',
    tone: '#ff7a2f',
    blurbTH: 'เปลวไฟยังคงเผาเนื้อเป้าอยู่',
  },
  ignited: {
    id: 'ignited',
    nameTH: 'ติดเชื้อเพลิง',
    tone: '#ffb347',
    blurbTH: 'เชื้อเพลิงบนเป้าติดไฟและลามต่อได้',
  },
  wet: {
    id: 'wet',
    nameTH: 'เปียกชุ่ม',
    tone: '#49b6ff',
    blurbTH: 'เป้าเปียกน้ำ นำไฟฟ้าได้ดีขึ้น',
  },
  frozen: {
    id: 'frozen',
    nameTH: 'แช่แข็ง',
    tone: '#9fe8ff',
    blurbTH: 'เป้าถูกความเย็นตรึงจนขยับไม่ได้',
  },
  chilled: {
    id: 'chilled',
    nameTH: 'หนาวเย็น',
    tone: '#bfefff',
    blurbTH: 'อุณหภูมิลดต่ำลง เสี่ยงจะกลายเป็นน้ำแข็ง',
  },
  shocked: {
    id: 'shocked',
    nameTH: 'ถูกไฟฟ้า',
    tone: '#ffe94d',
    blurbTH: 'กระแสไฟฟ้าวิ่งวนอยู่บนผิวเป้า',
  },
  melted: {
    id: 'melted',
    nameTH: 'หลอมละลาย',
    tone: '#ff9d52',
    blurbTH: 'เนื้อเป้าอ่อนตัวจนเสียรูป',
  },
  slick: {
    id: 'slick',
    nameTH: 'ลื่น',
    tone: '#63d2c8',
    blurbTH: 'พื้นผิวเป้าหล่อลื่นจนยึดเกาะไม่ได้',
  },
  crumbling: {
    id: 'crumbling',
    nameTH: 'แตกร่วน',
    tone: '#c0a062',
    blurbTH: 'โครงสร้างเป้าแตกระแหงและร่วงลง',
  },
  slowed: {
    id: 'slowed',
    nameTH: 'ช้าลง',
    tone: '#b39dff',
    blurbTH: 'เวลารอบตัวเป้าไหลช้ากว่าปกติ',
  },
  displaced: {
    id: 'displaced',
    nameTH: 'ถูกผลักออก',
    tone: '#8fb4ff',
    blurbTH: 'เป้าถูกแรงดึงหรือแรงดันพาออกจากที่เดิม',
  },
  dispelled: {
    id: 'dispelled',
    nameTH: 'ถูกสลาย',
    tone: '#d18cff',
    blurbTH: 'สถานะเวทอื่นบนเป้าถูกกลืนหายทั้งหมด',
  },
  transmuted: {
    id: 'transmuted',
    nameTH: 'แปรสภาพ',
    tone: '#7ee0a1',
    blurbTH: 'เนื้อสารของเป้ากลายเป็นธาตุอื่น',
  },
  shielded: {
    id: 'shielded',
    nameTH: 'มีเกราะ',
    tone: '#8fd7ff',
    blurbTH: 'มีผนังพลังห่อหุ้มอยู่รอบเป้า',
  },
};

export function statusDef(id: TargetStatus): StatusDef {
  return STATUSES[id];
}
