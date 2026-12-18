# ARCHITECTURE — Spellsmith Workshop #165

## 1) ภาพรวม

```
┌──────────────────────────────────────────────────────────────┐
│ src/engine/     pure deterministic rules  (no DOM, no React) │
│   types.ts        ทุก contract ของเกม                          │
│   tables.ts       ตารางค่าน้ำหนัก: ธาตุ/รูปร่าง/พฤติกรรม/…      │
│   engine.ts       castSpell(runes, opts) → SpellResult        │
│   resonance.ts    ตรวจเรโซแนนซ์ (10 กฎ, มีลำดับความสำคัญ)      │
│   combos.ts       ปฏิกิริยาพิเศษ 10 สูตร                        │
│   resolve.ts      คาถา × วัสดุเป้า → สถานะ/อำนาจ               │
│   discovery.ts    เงื่อนไขปลดล็อก + ความคืบหน้า                │
├──────────────────────────────────────────────────────────────┤
│ src/data/       เนื้อหา: 30 รูน, 13 archetypes, 6 เป้า, 14 สถานะ│
├──────────────────────────────────────────────────────────────┤
│ src/fx/         Canvas 2D renderer 13 archetypes (บริโภค VfxProfile)
├──────────────────────────────────────────────────────────────┤
│ src/art/        SVG glyph 30 แบบ (วาดด้วยโค้ด)                  │
├──────────────────────────────────────────────────────────────┤
│ src/state/      storage (versioned) + useGame hook + types     │
│ src/lib/        share code codec + id generator                │
├──────────────────────────────────────────────────────────────┤
│ src/components/ UI ทั้งหมด (หน้าเดียว, responsive)             │
└──────────────────────────────────────────────────────────────┘
```

**ทิศทางการพึ่งพา**: `components → state → engine → data`.
engine ไม่ import อะไรจาก `components`, `state`, `fx`, `art` เลย — ยกเว้น `data/runes` และ `data/targets`
(ซึ่งเป็นข้อมูลล้วน) ทำให้ engine ทดสอบได้โดยไม่ต้องมี jsdom

## 2) ไปป์ไลน์ของ `castSpell`

```
runes[] ─┬─ 1. structural validation  (จำนวน 1..3, allowlist, unlocked)
         ├─ 2. essence check           (ต้องมีธาตุอย่างน้อย 1 รูน)
         ├─ 3. structural conflicts    (mirror×2, time×2)
         ├─ 4. elemental discord       (fire+ice ไม่มี stabilize/transmute)
         ├─ 5. combo detection         (10 กฎ เรียงจากเฉพาะ→กว้าง)
         ├─ 6. void consumption        (void ไม่มี stabilize และไม่ใช่ hollow_mirror)
         ├─ 7. stat computation
         │      base(ธาตุหลัก)
         │      → blend ธาตุรอง 32%
         │      → ต่อรูน i: stat *= 1+(m-1)*w_i  ; stat += positional(category,i)*w_i
         │      → × resonance multipliers
         │      → × combo multipliers
         │      → clamp 1..100
         ├─ 8. stability gate          (stability < 22 → UNSTABLE_COLLAPSE)
         ├─ 9. form/archetype/statuses/count derivation
         └─ 10. VfxProfile + naming + contributions
                           ↓
                    SpellResult (ok | failure)
```

ค่าน้ำหนักช่อง `SLOT_WEIGHT = [1.00, 1.12, 1.04]` และ `POSITION_BONUS[category][slot]`
คือกลไกที่ทำให้ `fire>orb>burst` กับ `orb>fire>burst` ให้ผลต่างกันจริง (มี unit test ยืนยัน)

### Determinism
- `seed = options.seed ?? deriveSeed(canonicalId)` (FNV-1a ^ 0x9e3779b9)
- ตัวเลขทั้งหมดเป็นฟังก์ชันบริสุทธิ์ของ (runes, seed)
- seed ถูกใช้ที่ `vfx.seed` เท่านั้น → renderer ใช้ `mulberry32` ทำ jitter ของ particle
- ผลทดสอบ: `castSpell(x)` สองครั้งได้ object เท่ากันทุก byte

## 3) Target resolution

`resolveTarget(spell, targetId, currentStatuses)` ทำตามลำดับนี้:

1. ถ้าคาถามี `dispelled` → ล้างสถานะเดิมทั้งหมดก่อน
2. `MATERIAL_REACTIONS` (30 กฎ): ธาตุ × วัสดุ → เพิ่ม/ลบสถานะ, ปรับอำนาจ
3. ธาตุรองทำปฏิกิริยาซ้ำด้วยน้ำหนัก 40%
4. `STATUS_REACTIONS` (8 กฎ): สถานะที่มีอยู่แล้ว × ธาตุ → chain reaction
5. เติมสถานะของคาถาเอง

ผลลัพธ์: `{ statuses, added, removed, appliedPower, reactions[] }` — pure function
ผู้เรียก (useGame) เป็นเจ้าของ state จริง

## 4) State & persistence

```
useGame()
 ├─ persisted: PersistedState  ──debounce 350ms──▶ saveState()  ──▶ localStorage
 │    { version, spellbook[], discovery, unlocked[], settings }
 ├─ transient: slots[], result, castCount, targetStatuses, toasts
 └─ cast() : engine + resolve + discovery + toasts
```

- **โหลด**: `loadState()` ตรวจทุกฟิลด์แบบ defensive, กู้รายการที่เสียหายทีละรายการ,
  เติมรูน starter ที่หายไป (self-healing), migrate จาก version เก่า
- **บันทึกไม่ได้** (quota/blocked): คืน `{ok:false,error}` และ UI แสดง banner — เกมยังเล่นได้
- **ไม่บันทึก** slots/ผลลัพธ์ล่าสุด (transient) เพื่อไม่ให้เปิดมาเจอสถานะค้าง

## 5) VFX

`createFxStage(canvas, {reducedMotion})` คืน `{ play, preview, clear, resize, destroy, busy }`

```
play(profile, {from, to, durationMs})
  phase: charge → travel → impact → aftermath
  renderer: ARCHETYPE_RENDERERS[profile.archetype]
  coordinates: CSS px หลัง setTransform(dpr,…)
  cleanup: promise `finished` resolve ครั้งเดียว (รวมตอน cancel)
```

Workbench เป็นเจ้าของ canvas เดียวที่ครอบทั้ง workbench (`position:absolute; inset:0; z-index:25;
pointer-events:none`) แล้วคำนวณ `from` = กลางวงเวท, `to` = กลางเป้า จาก `getBoundingClientRect`
ทำให้คาถาบินข้าม panel ได้จริงในเส้นทางเดียว

## 6) Share code

```
SPS1.<base64url(JSON [1, ["fire","orb","burst"], seed, "ชื่อ"?])>.<fnv1a6>
```

- decode ตรวจ: ความยาว ≤ 512, จำนวนส่วน, prefix/version, checksum, base64url, JSON shape,
  allowlist รูน (`isRuneId`), จำนวน 1..3, seed เป็น uint32
- **ไม่ throw** ไม่ eval ไม่เรียก `Function` — คืน discriminated union พร้อมข้อความไทย
- ป้องกัน: แก้ rune หนึ่งตัวใน payload → checksum ไม่ตรง → ปฏิเสธ

## 7) Accessibility / responsive

- ปุ่ม "ร่ายทันที" + `Enter` เป็นทางเลือกจากการวาดวงเวท (การวาดไม่เปลี่ยนค่าสูตร)
- `aria-live` ที่ผลลัพธ์/สถานะเป้า/toast; `role="dialog"` + `aria-modal` ที่ modal ทุกตัว
- `Escape` ปิด layer บนสุด, focus-visible ring สีทอง
- breakpoint: ≥1024 สองคอลัมน์ · <1024 library เป็น bottom sheet + bottom nav ·
  <760 ปรับ topbar/stage เป็นคอลัมน์เดียว · <400 rune grid คอลัมน์เดียว
- `data-motion="reduced"` บน `<html>` ปิด animation ทั้งหมด + เคารพ `prefers-reduced-motion`

## 8) จุดที่ควรรู้ก่อนแก้โค้ด

| อยากแก้อะไร | แก้ที่ |
|---|---|
| เพิ่ม/แก้รูน | `src/data/runes.ts` (id ต้องมีใน `src/engine/types.ts` allowlist ด้วย) |
| ปรับสมดุลตัวเลข | `src/engine/tables.ts` |
| เพิ่มสูตรพิเศษ | `src/engine/combos.ts` + `ComboId` ใน types |
| เพิ่มสถานะ/ปฏิกิริยา | `src/data/statuses.ts`, `src/data/targets.ts` |
| เพิ่ม archetype | `src/engine/types.ts` (ARCHETYPE_IDS) + `src/data/archetypes.ts` + `src/fx/archetypes.ts` |
| เปลี่ยนหน้าตา | `src/styles.css` (design token อยู่บนสุด) |
| เปลี่ยน storage schema | `src/state/types.ts` (bump `SAVE_VERSION`) + `src/state/storage.ts` migration |
