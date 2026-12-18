# PRODUCT SPEC — Spellsmith Workshop #165

> แหล่งความจริงของโปรเจกต์นี้ แยกชัดระหว่าง **CONFIRMED** (ผู้ใช้ยืนยันแล้ว)
> และ **PROPOSED** (ค่าที่เอเจนต์เสนอและเลือกใช้ ย้อนกลับได้)

สถานะ: MVP พร้อมส่งมอบ · เวอร์ชันเอกสาร 1.1 · อัปเดตล่าสุด: 2026-11-29

---

## 1) CONFIRMED — ข้อกำหนดที่ผู้ใช้ยืนยัน

### 1.1 รูปแบบผลิตภัณฑ์

| # | ข้อกำหนด | สถานะ |
|---|---|---|
| C1 | เกมเว็บ Single-player, PC + Mobile | CONFIRMED |
| C2 | Sandbox ผสมคาถาอย่างอิสระ | CONFIRMED |
| C3 | ภาพ 2D Hand-painted Fantasy สีสด | CONFIRMED |
| C4 | **หน้าเดียวเท่านั้น** — ซ้ายโต๊ะสร้างเวท, ขวาคลังรูน | CONFIRMED |
| C5 | **ไม่มีห้องทดลองแยก** (คำตอบล่าสุดแทนที่ข้อกำหนดเดิม) | CONFIRMED |
| C6 | บนมือถือ: Workbench ด้านบน + Library แบบ tab/drawer/bottom sheet | CONFIRMED |
| C7 | รองรับแตะเลือกแทนการลาก | CONFIRMED |

### 1.2 รูน

| # | ข้อกำหนด | สถานะ |
|---|---|---|
| R1 | 5 หมวดขั้นต่ำ: ธาตุ, รูปร่าง, พฤติกรรม, คุณสมบัติ, พิเศษ | CONFIRMED |
| R2 | รวม 20–40 รูนเริ่มต้น | CONFIRMED |
| R3 | ใส่ได้สูงสุด 3 ช่อง วางหมวดใดในช่องใดก็ได้ | CONFIRMED |
| R4 | มีโครงสร้างแนะนำแต่ไม่บังคับ | CONFIRMED |
| R5 | รูนมีความหมายหลักที่เปลี่ยนบทบาทตามตำแหน่ง/บริบท | CONFIRMED |
| R6 | รูนซ้ำเกิด Resonance / ผลพิเศษ | CONFIRMED |
| R7 | รูนพื้นฐานใช้ได้ตั้งแต่เริ่ม, รูนพิเศษปลดล็อกด้วยการค้นพบ พร้อมคำใบ้ง่าย | CONFIRMED |
| R8 | ทุกรูนต้องมีผลจริง ไม่ใช่จำนวนบน UI | CONFIRMED |

### 1.3 Engine

| # | ข้อกำหนด | สถานะ |
|---|---|---|
| E1 | ผสมด้วยกฎอย่างเป็นระบบ (data-driven / deterministic) | CONFIRMED |
| E2 | ไม่ hardcode ทุกสูตร — มี special interactions / สูตรพิเศษ | CONFIRMED |
| E3 | Complexity ปานกลาง | CONFIRMED |
| E4 | สูตรเข้ากันไม่ได้ → **ล้มเหลวพร้อมเหตุผล** ไม่ใช่สุ่มสำเร็จ | CONFIRMED |
| E5 | คาถาที่ถูกต้องบางสูตรเกิดปฏิกิริยาเหนือความคาดหมาย | CONFIRMED |
| E6 | รักษาลำดับช่อง (ห้าม sort) | CONFIRMED |
| E7 | คืนผลเป็น structured `SpellResult` (success/failure, reason, form/effects, power/radius/duration/speed/stability, VFX profile, target statuses, version/seed) | CONFIRMED |
| E8 | ชื่อและผลของสูตรเดียวกันต้อง deterministic | CONFIRMED |
| E9 | Import code เป็น untrusted input: ตรวจ version, ขนาด, checksum, allowlist, **ห้าม eval** | CONFIRMED |

### 1.4 การร่ายและการทดสอบในหน้า

| # | ข้อกำหนด | สถานะ |
|---|---|---|
| V1 | จัดรูนก่อน แล้ววาดวงเวทด้วยเมาส์/นิ้วเพื่อร่าย | CONFIRMED |
| V2 | การวาดเป็นขั้นตอนแสดงผล ไม่เปลี่ยนค่าสูตร | CONFIRMED |
| V3 | มีทางเลือก cast แบบเข้าถึงได้ (ปุ่ม/คีย์บอร์ด) | CONFIRMED |
| V4 | เห็น VFX จริงและค่าสถานะ/คุณสมบัติของเวท | CONFIRMED |
| V5 | มีหุ่นฝึกและวัตถุให้เลือก + วัสดุต่างกัน | CONFIRMED |
| V6 | บางเวททำให้วัตถุเปลี่ยนสถานะ (Burning/Wet/Frozen/Shocked ฯลฯ) | CONFIRMED |
| V7 | Reset คืนเป้าโดยไม่ล้างรูน/Spellbook | CONFIRMED |
| V8 | ไม่ต้องมีฟิสิกส์ทำลายฉากเต็มรูปแบบ | CONFIRMED |

### 1.5 Spellbook / Persistence / Sharing

| # | ข้อกำหนด | สถานะ |
|---|---|---|
| S1 | ตั้งชื่อ, บันทึก/เรียกกลับ/แก้ชื่อ/ลบ/ดู stats | CONFIRMED |
| S2 | เก็บใน browser (localStorage/IndexedDB) ไม่มีบัญชี | CONFIRMED |
| S3 | แชร์สูตรผ่าน Code/Seed แบบ Export/Import โดยไม่ต้องออนไลน์ | CONFIRMED |
| S4 | Import ต้องมี preview และไม่ crash/execute เมื่อ input เสีย | CONFIRMED |
| S5 | Save schema version + recover จากข้อมูลเสีย/blocked storage | CONFIRMED |
| S6 | แจ้งว่าล้าง browser data อาจทำให้เซฟหาย | CONFIRMED |
| S7 | discovery unlock persistent | CONFIRMED |

### 1.6 ขอบเขตและข้อห้าม

- **ห้าม**: ห้องทดลอง/สนามต่อสู้/แผนที่เดิน/ตัวละคร RPG/3D world, multiplayer, login,
  cloud/backend บังคับ, ads, paywall, paid API, emoji หรือรูปทรงเรขาคณิตหยาบเป็น final art,
  asset ละเมิดสิทธิ์, ลบไฟล์เดิม/force reset/force push, ยุ่งกับ server โปรเจกต์อื่น,
  deploy/push remote/จ่ายเงินโดยไม่อนุญาต, อ้างการทดสอบที่ไม่ได้ทำจริง
- **ไม่เพิ่ม**: XP / เงิน / ภารกิจ / เรื่องราว โดยพลการ
- ลำดับสิทธิ์: คำตอบผู้ใช้ล่าสุด > ข้อกำหนดเดิม > ค่าเริ่มต้นที่เสนอ
- MVP priority: **(1) จำนวน/ความหลากหลายของรูน (2) ความสวย VFX (3) UI/UX + Spellbook**

---

## 2) PROPOSED — ค่าที่เอเจนต์เลือกใช้ (ย้อนกลับได้)

| # | ค่าเริ่มต้น | ที่เลือกใช้จริง | เหตุผล |
|---|---|---|---|
| P1 | 30 รูน = 5 หมวด × 6 | **30 รูน = 5 × 6** | อยู่กลางช่วง 20–40, สมดุลทุกหมวด |
| P2 | สูตรรองรับ 1–3 ช่อง | **1–3 ช่อง** | ตามข้อกำหนด R3 |
| P3 | React + TypeScript + Vite | **React 19 + TS 5.9 + Vite 7** | ตามข้อเสนอในมาสเตอร์พรอมป์ |
| P4 | Rune Engine pure TS | **pure TS ไม่มี DOM/React dependency** | ทดสอบได้ด้วย unit test ล้วน |
| P5 | Canvas 2D / SVG FX | **Canvas 2D สำหรับ VFX + SVG สำหรับอาร์ต** | เบา, คุมคุณภาพได้, ไม่มี asset ภายนอก |
| P6 | Vitest + browser tests | **Vitest + Playwright** | มี Chromium ให้ทดสอบจริง |
| P7 | ไม่ระบุ | **13 archetypes** (เกินขั้นต่ำ 8) | ความหลากหลายของ VFX |
| P8 | อย่างน้อย 20 สูตรตัวอย่าง | **25 สูตรใน test + สูตรที่ผู้เล่นสร้างเองไม่จำกัด** | เกินขั้นต่ำ |
| P9 | อย่างน้อย 5 interactions | **30 material reactions + 8 status reactions + 10 combos** | เกินขั้นต่ำมาก |
| P10 | ไม่ระบุ | **รูนเริ่มต้น 21 / ปลดล็อก 9** | "ส่วนใหญ่ใช้ได้ตั้งแต่เริ่ม" |

### 2.1 กฎของ Engine (สรุป — รายละเอียดใน `ARCHITECTURE.md`)

1. เรียงรูนตามลำดับช่อง ห้าม sort
2. ต้องมี **ธาตุอย่างน้อย 1 รูน** (แก่นคาถา) ไม่งั้น `NO_ESSENCE`
3. รูปร่างมาจากรูน form แรก → ถ้าไม่มี มาจาก behavior → ถ้าไม่มี มาจากธาตุ (deterministic)
4. ค่าพลัง = base ของธาตุหลัก → blend ธาตุรอง 32% → คูณ modifier ของแต่ละรูนถ่วงด้วยน้ำหนักช่อง
   `[1.00, 1.12, 1.04]` → บวก positional bonus ตามหมวด×ช่อง → คูณ resonance → คูณ combo → clamp 1..100
5. Resonance เรียงลำดับความสำคัญ: chorus (3 ซ้ำ) > duet (2 ซ้ำ) > elemental trinity > form trinity > คู่ธาตุ
6. Combo ตรวจจากมากไปน้อย (3 รูนก่อน) แล้วจึงคู่รูน — จับได้ตัวแรกชนะ
7. Failure ที่มีเหตุผล: EMPTY, TOO_MANY_RUNES, UNKNOWN_RUNE, LOCKED_RUNE, NO_ESSENCE,
   ELEMENTAL_DISCORD (เพลิง+น้ำแข็ง ไม่มีสถิต), VOID_CONSUMPTION, TEMPORAL_LOOP,
   MIRROR_FEEDBACK, UNSTABLE_COLLAPSE (เสถียร < 22)
8. Seed มาจาก hash ของสูตร เว้นแต่ผู้ใช้ระบุ — ใช้เฉพาะความสวยของ particles

---

## 3) บัญชีเนื้อหาจริง (ตรวจจากซอร์ส ไม่ใช่ประมาณ)

| ประเภท | จำนวน | ที่มา |
|---|---|---|
| รูน | 30 | `src/data/runes.ts` |
| หมวดรูน | 5 × 6 | `src/data/runes.ts` |
| Archetype (ตระกูลเอฟเฟกต์) | 13 | `src/data/archetypes.ts` |
| Target | 6 (straw, wood, stone, water, ice, iron) | `src/data/targets.ts` |
| Target status | 14 | `src/data/statuses.ts` |
| Material reaction | 30 | `src/data/targets.ts` |
| Status chain reaction | 8 | `src/data/targets.ts` |
| Special combo | 10 | `src/engine/combos.ts` |
| Resonance rule | 10 | `src/engine/resonance.ts` |
| Failure reason code | 11 | `src/engine/types.ts` |
| ตัวอย่างสูตรที่ทดสอบ | 25 | `src/engine/engine.test.ts` |
| Combo codex (คำใบ้) | 10 | `src/engine/combos.ts` |

---

## 4) Acceptance mapping

ข้อห้าม "ห้ามเรียกว่า COMPLETE ถ้า…" ทุกข้อ ถูกตรวจใน `docs/QA_REPORT.md`
พร้อมคำสั่งและผลจริง ดูตาราง Acceptance → Test ที่นั่น
