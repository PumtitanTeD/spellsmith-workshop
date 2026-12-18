# DECISIONS — Spellsmith Workshop #165

บันทึกการตัดสินใจเชิงเทคนิคที่ **ย้อนกลับได้** ซึ่งเอเจนต์เลือกเองตามอำนาจในมาสเตอร์พรอมป์
ทุกข้อระบุเหตุผลและผลกระทบหากต้องการเปลี่ยนภายหลัง

**DECISION_REQUIRED: ไม่มี** — ไม่มีเรื่องใดที่ต้องรอผู้ใช้อนุมัติก่อนดำเนินการต่อ
(ไม่มี deploy, ไม่มีค่าใช้จ่าย, ไม่มี paid API, ไม่มี backend)

---

## D1 — ใช้ npm แทน pnpm
**บริบท**: เครื่องไม่มี `pnpm` บน PATH (มีเฉพาะ bundled copy ในตัว DSH)
**เลือก**: npm 11.13 + Node 24.17
**เหตุผล**: เป็นตัวจัดการแพ็กเกจมาตรฐานที่ติดตั้งอยู่แล้ว ลดความเสี่ยง path/symlink บน Windows
**ย้อนกลับ**: เปลี่ยน `packageManager` แล้วรัน `pnpm import` ได้ทันที

## D2 — `noUncheckedIndexedAccess: false`, คง `strict: true`
**บริบท**: engine และ UI มีการ index array จำนวนมาก
**เลือก**: ปิดเฉพาะ option นี้
**เหตุผล**: ลด noise ใน UI code โดยยังคง strict/null-safety หลักไว้
**ย้อนกลับ**: เปิดแล้วไล่แก้ point-of-use ทั้งหมด (engine ระวังอยู่แล้วด้วยการเช็คค่า)

## D3 — Engine เป็น pure module ไม่มี React/DOM
**เลือก**: `src/engine/**` import ได้เฉพาะ type/data ภายใน
**เหตุผล**: unit test เร็วและ deterministic, ใช้ซ้ำกับ share code / spellbook snapshot ได้
**บังคับใช้โดย**: test `engine.test.ts` เรียก `castSpell` ได้โดยไม่ต้องมี jsdom

## D4 — ต้องมีธาตุอย่างน้อย 1 รูน (NO_ESSENCE)
**เลือก**: คาถาที่มีแต่รูปร่าง/พฤติกรรม/คุณสมบัติ → ล้มเหลวพร้อมเหตุผล
**เหตุผล**: ทำให้กฎ "ธาตุคือแก่น" ชัดและสอนผู้เล่นได้ ส่วนรูน special ยังต้องมีธาตุค้ำ
**ทางเลือกที่ตัดทิ้ง**: ให้ special สร้าง essence เอง — จะทำให้กฎซับซ้อนและ debug ยากขึ้น

## D5 — รูปร่าง/พฤติกรรมมีค่า default แบบ deterministic
**เลือก**: ไม่มี form rune → ใช้ behavior → ถ้าไม่มีอีก → ใช้ตารางธาตุ→รูปร่าง
**เหตุผล**: กัน dead-end (ผู้เล่นวางธาตุเดียวแล้วต้องได้อะไรบางอย่าง) ตามเป้าหมาย "ปลอด dead-end"
**ผลข้างเคียง**: `NO_MANIFESTATION` ถูกเก็บไว้ใน type แต่ไม่เกิดในทางปฏิบัติ

## D6 — Failure จากความไม่เสถียร (UNSTABLE_COLLAPSE) ที่ stability < 22
**เลือก**: ให้ความไม่เสถียรเป็นผลลัพธ์จริง ไม่ใช่แค่ตัวเลขลดหลั่น
**เหตุผล**: ทำให้ `amplify`/`void` มีความเสี่ยงที่วัดผลได้ และรูน `stabilize` มีคุณค่า
**ตรวจ**: sweep 3 รูนทั้ง 27,000 สูตร ยืนยันว่า success ทุกตัวมี stability ≥ 22

## D7 — VFX renderer รับเฉพาะ `VfxProfile`
**เลือก**: engine ไม่รู้จัก canvas เลย; `src/fx` เป็นผู้บริโภคเดียว
**เหตุผล**: แยก "ความจริงของเกม" ออกจาก "ความสวย" ทำให้ test ได้แยกกัน

## D8 — ใช้ Canvas overlay ครอบทั้ง workbench ไม่ใช่ canvas ต่อ component
**เลือก**: canvas เดียว absolute ครอบ workbench แล้วคำนวณ from/to จาก `getBoundingClientRect`
**เหตุผล**: คาถาบินจากวงเวทไปเป้าได้จริงด้วยเส้นทางเดียว, จัดการ cleanup ง่าย
**ข้อควรระวัง**: ต้อง `resize()` ใหม่เมื่อ layout เปลี่ยน (ผูกกับ `ResizeObserver`)

## D9 — Persistence: localStorage + schema version + self-healing
**เลือก**: key `spellsmith.save.v2`, ตรวจทุกฟิลด์แบบ defensive, กู้รายการที่เสียหายทีละรายการ
**เหตุผล**: ตาม S5/S6 และต้องเล่นได้แม้ storage ถูกบล็อก
**ย้อนกลับ**: เปลี่ยน adapter ใน `src/state/storage.ts` โดยไม่กระทบ UI

## D10 — Share code รูปแบบ `SPS1.<base64url JSON>.<checksum>`
**เลือก**: JSON แบบ positional array `[1, runes, seed, name?]` + FNV-1a 6 hex
**เหตุผล**: สั้น ก๊อปวางง่าย, ตรวจ corruption ได้โดยไม่ต้องมี crypto lib, ตรวจ allowlist ได้
**ไม่ใช้**: eval / Function / atob ที่พึ่ง browser-only API

## D11 — ไม่ใช้ library UI ภายนอก
**เลือก**: CSS เขียนเองทั้งหมด + SVG อาร์ตเขียนเอง
**เหตุผล**: คุมลุค hand-painted fantasy ได้ตรงกว่า component library สำเร็จรูป และไม่มี asset ละเมิดสิทธิ์
**ข้อจำกัด**: ไม่มี design system สำเร็จรูป จึงต้องคุม spacing/typography เอง

## D12 — ฟอนต์จาก Google Fonts (CDN) แต่มี fallback
**เลือก**: Cinzel Decorative + Noto Serif Thai + Sarabun พร้อม fallback serif/sans
**เหตุผล**: ต้องการ Thai serif ที่อ่านสวย; ถ้าออฟไลน์จะ fallback เป็น system font โดยไม่พัง
**หมายเหตุ**: เกมเล่นได้เต็มรูปแบบโดยไม่ต้องโหลดฟอนต์ (ไม่มี logic ผูกกับฟอนต์)

## D13 — Motion: `auto | on | off` + เคารพ `prefers-reduced-motion`
**เลือก**: ค่าเริ่มต้น `auto` (ตามระบบ) และสลับได้จาก top bar; เขียน `data-motion` ที่ `<html>`
**เหตุผล**: ตามข้อกำหนด accessibility โดยไม่บังคับผู้เล่นที่ต้องการเอฟเฟกต์เต็ม

## D14 — Enter = ร่าย, Escape = ปิด layer บนสุด
**เลือก**: keyboard shortcut เสริมปุ่มที่มีอยู่แล้ว
**เหตุผล**: ทางเลือกเข้าถึงได้ตาม V3 และไม่ชนกับ input/button ที่กำลังโฟกัส

## D15 — สถานะเป้าไม่ผูกกับ HP/ตัวเลขความเสียหาย
**เลือก**: เก็บเป็นเซตของ status + ค่า `appliedPower` แสดงเป็น %
**เหตุผล**: สเปกบอก "ไม่ต้องมีฟิสิกส์ทำลายฉากเต็มรูปแบบ" และหลีกเลี่ยงระบบ RPG ที่ถูกห้าม
