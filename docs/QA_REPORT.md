# QA REPORT — Spellsmith Workshop #165

วันที่ทดสอบ: 2026-11-29 · สภาพแวดล้อม: Windows, Node v24.17.0, npm 11.13.0,
Chromium (Playwright 1.65.1), headless

**สรุป: PASS** — gate ทั้งหมดผ่าน, ไม่มี Critical/High bug ค้าง

| Gate | คำสั่ง | ผลจริง |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | exit 0, ไม่มี error |
| Lint | `npm run lint` | exit 0 (typescript-eslint + react-hooks, `--max-warnings 0`) |
| Unit / integration | `npx vitest run` | **4 ไฟล์ · 109 tests passed** |
| Production build | `npm run build` | ✓ built in 2.71s — js 432.59 kB (gzip 128.78), css 42.15 kB (gzip 9.54) |
| Browser E2E | `node scripts/qa-browser.mjs` | **31/31 checks passed** (Chromium จริง) |
| Accessibility | `node scripts/qa-a11y.mjs` | **6/6 scenarios — 0 violations** (axe-core, WCAG 2.1 A/AA) |
| Responsive | 1366×768 · 768×1024 · 390×844 · 360×800 · 1440×900 | ไม่ล้นแนวนอน (overflow 0px ทุกขนาด) |

---

## 1) Test matrix ขั้นต่ำตามมาสเตอร์พรอมป์ §5

| ข้อกำหนดใน test matrix | ครอบคลุมโดย | ผล |
|---|---|---|
| `fire/orb/burst` vs `orb/fire/burst` | `engine.test.ts` › slot order matters | PASS — stats ต่างกันจริง |
| รูนซ้ำ 2 / 3 | resonance tests | PASS — duet ×1.25, chorus ×1.60 |
| incompatibility | discord / void / mirror / time tests | PASS — 4 กรณีล้มเหลวพร้อมเหตุผล |
| invalid rune IDs | unknown rune test + share fuzz | PASS — ไม่ throw |
| same seed / same result | determinism tests | PASS — object เท่ากันทุก byte |
| 20 สูตร / 8 archetypes / 5 interactions | content depth tests | PASS — 25 สูตร, 13 archetypes, 10 combos |
| unlock once / persist | discovery + storage tests + reload E2E | PASS |
| วาด cast mouse + touch | E2E `drawCircle` (pointer) + fast-cast | PASS |
| target status + reset | E2E 3 checks | PASS |
| save → refresh → load / rename / delete | storage tests + E2E reload | PASS |
| export → import | shareCode roundtrip + E2E | PASS |
| code เสีย / ใหญ่ / ต่างเวอร์ชัน | shareCode error tests (9 codes + fuzz 24) | PASS |
| UI 1366×768, 390×844, 360×800, 768×1024 | E2E responsive sweep | PASS |
| keyboard / reduced motion | E2E Enter cast + `data-motion` check | PASS |

---

## 2) Acceptance Lock (§5 ของมาสเตอร์พรอมป์)

ข้อห้าม "ห้ามเรียกว่า COMPLETE ถ้า…" — ตรวจทีละข้อ:

| # | เงื่อนไข | หลักฐาน | ผล |
|---|---|---|---|
| 1 | มีรูนใช้งานจริง 20–40 ตัว ครบ 5 หมวด | 30 รูน, 5×6, test 'ships exactly 30 runes' | ✅ |
| 2 | ผสมได้ถึง 3 ช่อง ไม่จำกัดหมวดตามช่อง | `MAX_RUNES=3`, ไม่มี kategori→slot constraint, E2E 3 ช่อง | ✅ |
| 3 | ลำดับ / รูนซ้ำ มีผล | order-sensitive stats + resonance tests | ✅ |
| 4 | สูตรผิดมีเหตุผล | 11 failure codes พร้อม message + hint ภาษาไทย | ✅ |
| 5 | FX ตอบสนองสูตร | `VfxProfile` มาจาก engine, 13 renderer, E2E screenshot | ✅ |
| 6 | target status + reset ในหน้า | 14 สถานะ, E2E 3 checks | ✅ |
| 7 | spellbook บันทึกหลัง refresh | E2E reload check + 18 storage tests | ✅ |
| 8 | discovery + share code ใช้ได้ | 9 รูนปลดล็อก, E2E 23/30 หลังรีเฟรช, share roundtrip | ✅ |
| 9 | มือถือใช้งานได้ | 390×844 / 360×800, bottom sheet, tap-to-slot | ✅ |
| 10 | งานภาพไม่ใช่ placeholder | glyph 30 แบบ authored SVG, เป้า 6 แบบ SVG, 13 VFX Canvas | ✅ |
| 11 | build / tests ผ่าน | ตารางด้านบน | ✅ |
| 12 | ไม่มี Critical/High bug ค้าง | 4 bug ที่พบถูกแก้และ rerun ผ่าน | ✅ |

### บั๊กที่พบและแก้แล้ว (พร้อม rerun)

| # | Severity | อาการ | สาเหตุ | การแก้ | สถานะ |
|---|---|---|---|---|---|
| B1 | High | วาดวงเวทครบรอบแล้วคาถาไม่ยิง | ต้องครบ 88% ของ 96 bins แต่การลากจริงให้จุดไม่พอ | ลดเป็น 48 bins, เกณฑ์ 80%, ยิงทันทีเมื่อวงปิด | แก้แล้ว · QA ผ่าน |
| B2 | Medium | detail panel กิน 42% ของ bottom sheet ตั้งแต่เปิด | default selection = 'fire' | เริ่มต้นไม่เลือกอะไร | แก้แล้ว |
| B3 | Medium | แตะ `+` บนมือถือแล้ว sheet ปิดทันที | `onAddRune` สลับ tab | เอาการสลับ tab ออก | แก้แล้ว |
| B4 | Medium | result panel ตกขอบจอที่ 1440×900 | ระยะห่าง/ความสูง arena มากเกิน | จำกัดความสูง pedestal + ลด spacing | แก้แล้ว |
| B5 | Medium | a11y: `label-content-name-mismatch` 30 การ์ด + ปุ่มปิด sheet | `aria-label` ไม่มีข้อความที่มองเห็นครบ | ใช้ `.sr-only` แทน aria-label ที่ขัดแย้ง | แก้แล้ว · axe 0 violation |
| B6 | Low | การ์ดรูนที่ล็อก hint ทับบรรทัดหมวด | hint เป็น absolute | ย้าย hint ไปแทนบรรทัดหมวด + ย่อข้อความ | แก้แล้ว |
| B7 | Low | craft-floor: kicker เหนือหัวข้อ, gradient text, one-sided border, nested card | ตามสไตล์รอบแรก | ลบ/เปลี่ยนทั้งหมด | แก้แล้ว |

---

## 3) สิ่งที่ทดสอบแล้ว vs ยังไม่ได้ทดสอบ

### ทดสอบจริงแล้ว
- Chromium (headless) เวอร์ชันล่าสุด — flow ครบ: onboarding → ผสมรูน → วาดวงเวท → ร่าย →
  สถานะเป้า → reset → บันทึก → สมุดเวท → แชร์ → นำเข้า → รีเฟรช → ยังอยู่
- keyboard: `Enter` ร่าย, `Escape` ปิด modal
- pointer/วาดวงเวทด้วยเมาส์ (เหตุการณ์ pointer จริงใน Chromium)
- axe-core WCAG 2.1 A/AA 6 หน้าจอ → 0 violation
- 5 ขนาดหน้าจอ (1440×900, 1366×768, 768×1024, 390×844, 360×800)

### **NOT VERIFIED** (ไม่ได้ทดสอบ — ไม่กล่าวอ้างว่าผ่าน)
| เรื่อง | เหตุผล |
|---|---|
| Safari / Firefox | ติดตั้งเฉพาะ Chromium; ไม่ได้รันข้ามเบราว์เซอร์ |
| อุปกรณ์มือถือจริง (iOS/Android) | ทดสอบด้วย emulation + pointer events เท่านั้น ไม่ได้ทดสอบ touch จริง/ momentum scroll |
| Screen reader (NVDA / VoiceOver / TalkBack) | ตรวจด้วย axe-core อย่างเดียว ไม่ได้ฟังเสียงจริง |
| Performance บนฮาร์ดแวร์ต่ำ | ไม่ได้ทำ CPU/GPU throttling profile; bundle 432 kB (gzip 129 kB) ยังไม่ได้วัดบน 3G จริง |
| Offline / ฟอนต์โหลดไม่สำเร็จ | ไม่ได้ตัดเน็ตทดสอบ (มี fallback ใน CSS แต่ไม่ได้ยืนยันด้วยตา) |
| localStorage เต็มจริง (quota จริง) | จำลองด้วย stub ใน unit test เท่านั้น |
| การพิมพ์ภาษาไทยด้วย IME | ไม่ได้ทดสอบ composition events ในช่องชื่อคาถา |

---

## 4) ข้อจำกัดที่ทราบ

1. **อาร์ตเป็น procedural ทั้งหมด** — glyph/เป้า/VFX วาดด้วย SVG + Canvas ในโค้ด ไม่มีไฟล์ภาพ
   (ตั้งใจ: หลีกเลี่ยง asset ภายนอกและปัญหาสิทธิ์) จึงไม่มี texture แบบ hand-painted จริง
   แต่มี-layer แสง เงา และ grading ให้ใกล้เคียง
2. **ไม่มีเสียง** — ไม่อยู่ในขอบเขต MVP ที่ยืนยัน และไม่ได้เพิ่มโดยพลการ
3. **หน้าเวทยาวเกิน 1 viewport ที่ 1440×900** — ต้องเลื่อนเล็กน้อยเพื่อเห็นแถบ stats ครบ
   (ผลลัพธ์ชื่อคาถา + badge อยู่ในจอแรกแล้ว)
4. **เก็บข้อมูลฝั่ง client เท่านั้น** — ล้าง browser data แล้วหาย (แจ้งใน UI แล้ว)
5. **ไม่มี backend / ไม่มี deploy** — ตามข้อห้ามของมาสเตอร์พรอมป์

---

## 5) วิธีรันซ้ำ

```bash
npm install
npm run verify                 # typecheck + lint + test + build
npm run build                  # ต้อง build ก่อน E2E
npm run preview &              # หรือ npx vite preview --port 4650
npm run qa:browser             # 31 checks + screenshots
npm run qa:a11y                # axe-core 6 scenarios
```

screenshots ที่ได้จากการรันจริงอยู่ที่ `docs/screenshots/` (10 ไฟล์)
