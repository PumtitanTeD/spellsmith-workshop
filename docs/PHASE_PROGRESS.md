# PHASE PROGRESS — Spellsmith Workshop #165

บันทึกสถานะจริงของแต่ละ Phase พร้อมหลักฐานคำสั่งทดสอบและผลที่ได้
รูปแบบ: **Phase / สถานะ / สิ่งที่ทำ / คำสั่งทดสอบและผลจริง / ปัญหา / DECISION_REQUIRED / ก้าวต่อไป**

> Resume: ถ้าได้รับมาสเตอร์พรอมป์ซ้ำ ให้อ่านไฟล์นี้ก่อนแล้วทำต่อจาก Phase ที่ค้าง
> **ห้ามสร้างโปรเจกต์ใหม่ทับ**

---

## Phase 00 — Audit · **PASS**

**สิ่งที่ทำ**
- ตรวจโฟลเดอร์โปรเจกต์ → **ว่างเปล่า**, ไม่ใช่ git repo,
  ไม่มีไฟล์เดิมให้รักษา
- ตรวจ toolchain: Node v24.17.0, npm 11.13.0, git 2.56.0, pnpm ไม่มีบน PATH (ดู DECISIONS D1)
- สร้างเอกสาร: `docs/PRODUCT_SPEC.md` (CONFIRMED vs PROPOSED), `docs/DECISIONS.md`,
  `docs/PHASE_PROGRESS.md`, `docs/ARCHITECTURE.md`
- บันทึก **NO SEPARATE LAB ROOM** ไว้ใน PRODUCT_SPEC C5 และ ARCHITECTURE
- บันทึกวิธีรันใน `README.md`

**หลักฐาน**
- `Get-ChildItem -Force` → ไม่มีรายการ (ว่าง)
- `git status` → `fatal: not a git repository` (ยืนยันว่าเป็น greenfield)

**ปัญหา**: ไม่มี · **DECISION_REQUIRED**: ไม่มี

---

## Phase 01 — Foundation · **PASS**

**สิ่งที่ทำ**
- Vite 7 + React 19 + TS 5.9, path/tsconfig แบบ strict, `vitest` + jsdom, ESLint 9 (flat config)
- design token + theme ใน `src/styles.css` (สี/ฟอนต์/ระยะ/radius/shadow)
- โครงหน้าเดียว: topbar + workbench (ซ้าย) + library (ขวา) + modal layer + toast layer
- state hook `src/state/useGame.ts`, ระบบ error/empty state, storage adapter
- script: `dev`, `build`, `preview`, `typecheck`, `lint`, `test`, `verify`, `qa:browser`

**คำสั่งทดสอบและผลจริง**
```
npx tsc --noEmit        → exit 0 (ไม่มี error)
npm run build           → ✓ built in 3.40s, dist/index.html 1.20 kB, css 42.15 kB, js 432.63 kB
```

**ปัญหา**: ไม่มี · **DECISION_REQUIRED**: ไม่มี

---

## Phase 02 — Runes · **PASS**

**สิ่งที่ทำ**
- 30 รูน = 5 หมวด × 6 (ธาตุ/รูปร่าง/พฤติกรรม/คุณสมบัติ/พิเศษ) ใน `src/data/runes.ts`
- ทุกรูนมี: id ถาวร, หมวด, ชื่อ TH/EN, glyph ต้นฉบับ, summary, description, tags, lore,
  unlock condition + คำใบ้ภาษาไทย
- glyph 30 แบบวาดด้วย SVG ในโค้ด (`src/art/glyphs.tsx`) — ไม่มี emoji, ไม่มี geometry หยาบ
- drag & drop (HTML5) + ปุ่ม `+` สำหรับแตะ, 3 ช่อง, reorder ด้วยการลาก, ลบทีละช่อง, ล้างทั้งหมด
- ค้นหา (ชื่อ TH/EN/summary/tags) + กรอง 5 หมวด + empty state + แสดงความคืบหน้าปลดล็อกบนการ์ด

**คำสั่งทดสอบและผลจริง**
```
npx vitest run src/engine      → 41 tests passed
  · 'ships exactly 30 runes across the 5 categories'      PASS
  · 'has unique ids that match the engine allowlist'      PASS
  · 'gives every rune real descriptive content…'          PASS
  · 'keeps at least 20 runes available from the start'    PASS (21)
  · 'gives every rune its own glyph'                      PASS (30 unique)
browser QA: 'คลังรูนมี 30 การ์ด' PASS · 'ทุกการ์ดมี glyph SVG' PASS · 'วางรูนได้ 3 ช่อง' PASS
```

**ปัญหา**: ไม่มี · **DECISION_REQUIRED**: ไม่มี

---

## Phase 03 — Engine · **PASS**

**สิ่งที่ทำ**
- pure engine (ไม่ import React/DOM): `castSpell(runes, opts) → SpellResult`
- ลำดับช่องถูก preserve 100% (ไม่มี sort) + positional weights/bonuses ทำให้ลำดับมีผลจริง
- resonance 10 กฎ (duet/chorus/trinity/คู่ธาตุ), combo 10 สูตร, failure 11 รหัสพร้อมเหตุผล+ทางแก้
- clamp ค่า 1..100 ทุก stat, stability gate < 22 → ล่มสลาย
- structured result: form/archetype/stats/statuses/tags/resonance/combo/VfxProfile/seed/version/contributions

**คำสั่งทดสอบและผลจริง**
```
npx vitest run src/engine → 41/41 passed (4.3s)
  · determinism (same runes → identical object)                 PASS
  · explicit seed changes vfx.seed but NOT stats                PASS
  · fire>orb>burst ≠ orb>fire>burst                             PASS
  · never sorts the runes (burst>fire>orb)                      PASS
  · duet / chorus / storm_conduit / elemental_trinity           PASS
  · EMPTY, TOO_MANY_RUNES, UNKNOWN_RUNE, LOCKED_RUNE, NO_ESSENCE,
    ELEMENTAL_DISCORD, VOID_CONSUMPTION, MIRROR_FEEDBACK, TEMPORAL_LOOP  PASS (9)
  · full sweep 27,000 three-rune spells: all stats finite & in 1..100,
    all successes have stability ≥ 22, successes > 10,000       PASS
  · ≥20 example recipes succeed (25 written)                    PASS
  · ≥8 distinct archetypes reachable                            PASS (13)
  · ≥5 special interactions reachable                           PASS (10 combos available)
  · every property rune changes ≥1 stat                         PASS
  · every special rune changes the result                       PASS
```

**ปัญหา**: ไม่มี · **DECISION_REQUIRED**: ไม่มี

---

## Phase 04 — Casting · **PASS**

**สิ่งที่ทำ**
- วาดวงเวทด้วยเมาส์/นิ้วบน canvas (pointer events + `touch-action: none`), วัดความครบรอบ
  ด้วย 48 angular bins, ยิงคาถาทันทีที่วงปิด (≥80%) — ไม่ต้องรอปล่อยนิ้ว
- ทางเลือกเข้าถึงได้: ปุ่ม `ร่ายทันที` + `Enter`
- **การวาดไม่เปลี่ยนค่าสูตร** — ใช้ `castSpell` ตัวเดียวกันทั้งสองทาง
- FX lifecycle ผ่าน `createFxStage` (charge → travel → impact → aftermath), cleanup + cancel
- คาถาล้มเหลวเล่น FX "fizzle" สีหม่น ไม่เล่น success FX

**คำสั่งทดสอบและผลจริง**
```
npx vitest run src/fx → 23/23 passed
  · registry มีครบ 13 archetype
  · ทุก archetype วาดจริง (>50 paint ops) และ promise `finished` resolve ครั้งเดียว
  · cancel/clear/destroy เก็บกวาดครบ, preview ไม่ schedule frame
browser QA:
  · 'วาดวงเวทแล้วร่ายสำเร็จ' PASS (ชื่อคาถา: เพลิงดวงประทุ)
  · 'สูตรผิดแสดงความล้มเหลวพร้อมเหตุผล' PASS
  · 'กด Enter เพื่อร่ายได้' PASS
```

**ปัญหา**: พบ bug จริง 1 ตัว — gesture ต้องใช้ 96 bins แต่การลากทดสอบให้ 56 จุด → ครบเพียง 58%
จึงไม่ยิงคาถา **แก้แล้ว** (ลดเป็น 48 bins + ยิงทันทีเมื่อครบ) และ QA ผ่าน

**DECISION_REQUIRED**: ไม่มี

---

## Phase 05 — Targets · **PASS**

**สิ่งที่ทำ**
- เป้า 6 ชนิด: ฟาง / ไม้โกงกาง / หินแกรนิต / อ่างน้ำ / ก้อนน้ำแข็ง / ทั่งเหล็ก
- ภาพเป้าวาดด้วย SVG ต่อชนิด + overlay สถานะ (ลุกไหม้/แช่แข็ง/เปียก/ไฟฟ้า/แตกร่วน/แยกออก ฯลฯ)
- 14 สถานะ + 30 material reactions + 8 status chain reactions
- `คืนสภาพเป้า` reset สถานะโดยไม่ล้างรูน/สมุดเวท
- แสดง "ผลกระทบล่าสุด" + อานุภาพ %

**คำสั่งทดสอบและผลจริง**
```
browser QA:
  · 'เป้าได้รับสถานะจากคาถา' PASS (2 สถานะ: ลุกไหม้, ติดเชื้อเพลิง)
  · 'คืนสภาพเป้าไม่ล้างรูน' PASS (เหลือ 2 ช่อง)
  · 'คืนสภาพเป้าแล้วสถานะกลับเป็นค่าเริ่มต้น' PASS (เหลือ 0)
  · 'แสดงค่าสถานะครบ 5 แท่ง' PASS
```

**ปัญหา**: ไม่มี · **DECISION_REQUIRED**: ไม่มี

---

## Phase 06 — Spellbook & Discovery · **PASS**

**สิ่งที่ทำ**
- บันทึก/โหลด/เปลี่ยนชื่อ/ลบ/ดู stats, ตั้งชื่อเองได้ (≤60 ตัวอักษร)
- discovery: 9 รูนปลดล็อกด้วยเงื่อนไขค้นพบ + คำใบ้ + แถบความคืบหน้า
- persistence: `localStorage` key `spellsmith.save.v2`, schema version, defensive validate,
  migration, self-healing, แจ้งเตือนเมื่อบันทึกไม่ได้/กู้ข้อมูลได้
- toast แจ้งเมื่อปลดล็อกรูนใหม่

**คำสั่งทดสอบและผลจริง**
```
npx vitest run src/state → 18/18 passed
  · save→load roundtrip · corrupt JSON → defaults + recovered
  · salvages good entries from a broken array · old version migrates
  · quota error → ok:false + ข้อความไทย · unlocked self-heals to starters
  · importStateJson rejects garbage without throwing
browser QA:
  · 'บันทึกคาถาลงสมุดเวทได้' PASS · 'สมุดเวทแสดงรายการที่บันทึก' PASS
  · 'รีเฟรชแล้วสมุดเวทยังอยู่' PASS
  · 'รีเฟรชแล้วรูนที่ปลดล็อกยังอยู่' PASS (23/30 หลังทดสอบ)
```

**ปัญหา**: ไม่มี · **DECISION_REQUIRED**: ไม่มี

---

## Phase 07 — Sharing · **PASS**

**สิ่งที่ทำ**
- share code: `SPS1.<base64url(JSON)>.<fnv1a6>` — ลำดับรูน + seed + ชื่อไม่บังคับ
- export: แสดงรหัส + ปุ่มคัดลอก; import: preview ก่อนนำเข้า, เตือนถ้ามีรูนที่ยังไม่ปลดล็อก
- ตรวจ version/ขนาด ≤512/checksum/allowlist/จำนวน 1–3 — **ไม่ใช้ eval/Function**
- reject input เสียโดยไม่ crash

**คำสั่งทดสอบและผลจริง**
```
npx vitest run src/lib → 27/27 passed
  · roundtrip preserves ['orb','fire','burst'] order + seed + Thai name
  · every one of 9 error codes reachable
  · swapped rune caught by checksum
  · 24-string fuzz: never throws
browser QA:
  · 'สร้างรหัสแชร์ได้' PASS (SPS1.WzEsWyJ3YXRlciIsImxpZ2h…)
  · 'นำเข้ารหัสที่ถูกต้องได้' PASS · 'นำเข้าสูตรแล้วรูนขึ้นโต๊ะครบ 3 ช่อง' PASS
  · 'ปฏิเสธรหัสที่เสียหายโดยไม่ crash' PASS
```

**ปัญหา**: ไม่มี · **DECISION_REQUIRED**: ไม่มี

---

## Phase 08 — Art & VFX · **PASS**

**สิ่งที่ทำ**
- glyph 30 แบบ (SVG, authored, unique gradient ids, safe-box audit)
- เป้า 6 แบบ + dais sigil, สถานะ overlay 8 แบบ, ไอคอนเวกเตอร์ (ไม่ใช้ emoji เป็น art)
- 13 archetype VFX บน Canvas 2D: layered glow, particles pool 700, trail, shockwave, scorch, debris
- palette 6 ธาตุ × 5 เฉด, secondary element accent ≤25%
- UI: parchment-dark panel, gold filigree, starfield, magic-circle 2 วงหมุนสวนทาง

**คำสั่งทดสอบและผลจริง**
```
npx vitest run src/fx → 23/23 passed (13/13 archetypes draw & clean up)
browser QA screenshots: docs/screenshots/desktop-cast-result.png (VFX กระทบเป้าจริง)
  · ไม่มี console error / page error ตลอดทั้ง flow  PASS
```

**ปัญหา**: การออกแบบรอบแรกมี "kicker เหนือหัวข้อ", gradient text, one-sided border,
nested card — ถูกจับด้วย craft-floor แล้ว **แก้แล้วทั้งหมด**

**DECISION_REQUIRED**: ไม่มี

---

## Phase 09 — UX / Mobile · **PASS**

**สิ่งที่ทำ**
- onboarding 3 ขั้น (แสดงครั้งแรก, เปิดซ้ำได้จาก topbar)
- error state: storage banner, search empty state, spellbook empty state, guard save/share
- keyboard: `Enter` ร่าย, `Escape` ปิด layer บนสุด, focus-visible ring
- responsive: 1440 / 1366×768 / 768×1024 / 390×844 / 360×800
- `prefers-reduced-motion` + สวิตช์ motion 3 ระดับ (`auto/on/off`)
- mobile: bottom nav 4 ปุ่ม, library เป็น bottom sheet, แตะเพิ่มรูนได้

**คำสั่งทดสอบและผลจริง**
```
browser QA (31 checks):
  · 'ไม่มีการล้นแนวนอนที่ 1440px/1366/768/390/360' PASS ทุกขนาด (overflow 0px)
  · 'มือถือมี bottom nav' PASS · 'เปิดคลังรูนเป็น bottom sheet ได้' PASS
  · 'แตะเพิ่มรูนบนมือถือแล้วขึ้นโต๊ะ' PASS (3 ช่อง)
  · 'เคารพ prefers-reduced-motion' PASS (data-motion=reduced)
```

**ปัญหา**: พบ 3 ตัวจากการดู screenshot จริง แล้วแก้:
1. result panel ถูกดันตกจอที่ 1440×900 → ลดระยะห่าง/จำกัดความสูง pedestal จนเห็นผลลัพธ์ในจอแรก
2. detail panel กินพื้นที่ 42% ของ sheet ตั้งแต่เปิด → เปลี่ยนเป็นไม่เลือกอะไรเริ่มต้น
3. ปุ่ม `+` บนมือถือปิด sheet ทันที → เอาการสลับ tab ออก

**DECISION_REQUIRED**: ไม่มี

---

## Phase 10 — QA · **PASS**

**คำสั่งทดสอบและผลจริง (รันจริงทั้งหมด)**

| Gate | คำสั่ง | ผล |
|---|---|---|
| typecheck | `npx tsc --noEmit` | exit 0 |
| lint | `npm run lint` | exit 0 · no warnings |
| unit/integration | `npx vitest run` | **4 files, 109 tests passed** |
| build | `npm run build` | ✓ built, js 432.63 kB / gzip 128.78 kB |
| browser E2E | `node scripts/qa-browser.mjs` | **31/31 checks passed** |
| accessibility | `node scripts/qa-a11y.mjs` | **6/6 scenarios, 0 violations** (axe-core WCAG 2.1 A/AA) |
| responsive | ตามข้อ 5 ของมาสเตอร์พรอมป์ | 1440/1366×768/768×1024/390×844/360×800 — ไม่ล้น |
| console health | browser QA | 0 console error, 0 page error |

**Critical/High bugs ค้าง**: ไม่มี (bug ที่พบทั้ง 4 ตัวถูกแก้และ rerun ผ่านแล้ว)

**DECISION_REQUIRED**: ไม่มี

---

## Phase 11 — Handoff · **PASS**

**สิ่งที่ทำ**
- `README.md` (รัน/build/test/วิธีเล่น/เนื้อหา/ข้อจำกัด)
- `docs/ARCHITECTURE.md`, `docs/QA_REPORT.md`, `docs/PRODUCT_SPEC.md`,
  `docs/DECISIONS.md`, `docs/PHASE_PROGRESS.md`
- screenshots จริง 10 ไฟล์ใน `docs/screenshots/`
- สรุปข้อจำกัดและสิ่งที่ยังไม่ได้ทดสอบใน QA_REPORT

**ก้าวต่อไป (ถ้ามีเวลาต่อ)**: เสียงเอฟเฟกต์ (นอกขอบเขต MVP), โหมดเทียบสูตรข้างกัน,
export/import สมุดเวททั้งเล่มเป็น JSON ผ่าน UI
