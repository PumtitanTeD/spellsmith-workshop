/**
 * Browser QA for Spellsmith Workshop.
 *
 * Drives the *built* app in real Chromium (headless), exercises the whole
 * core loop, captures screenshots, and fails on console/page errors or
 * layout overflow.
 *
 *   node scripts/qa-browser.mjs [baseUrl]
 *
 * Default baseUrl: http://127.0.0.1:4650
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.argv[2] ?? 'http://127.0.0.1:4650';
const SHOTS = path.resolve('docs/screenshots');

const results = [];
let failures = 0;

function check(name, condition, detail = '') {
  const ok = Boolean(condition);
  if (!ok) failures += 1;
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  return ok;
}

async function shot(page, name) {
  // Let modal/panel entrance animations settle so the capture is the real
  // rendered state, not the first frame of a fade.
  await page.waitForTimeout(420);
  await page.screenshot({ path: path.join(SHOTS, name), fullPage: false });
  console.log(`      ↳ screenshot docs/screenshots/${name}`);
}

async function drawCircle(page) {
  const box = await page.locator('.magic-circle__trace').boundingBox();
  if (!box) throw new Error('magic circle canvas not found');
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const radius = box.width * 0.34;
  await page.mouse.move(cx + radius, cy);
  await page.mouse.down();
  const steps = 120;
  for (let i = 1; i <= steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    await page.mouse.move(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  await page.mouse.up();
}

async function addRune(page, runeId) {
  await page.locator(`[data-rune="${runeId}"] .rune-card__add`).click();
}

async function main() {
  await mkdir(SHOTS, { recursive: true });

  const browser = await chromium.launch();
  const consoleErrors = [];
  const pageErrors = [];

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (error) => pageErrors.push(String(error)));

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.app', { timeout: 15_000 });

  /* ---------- first run ---------- */
  check('แอปโหลดและแสดง topbar', await page.locator('.topbar__title').isVisible());
  const onboardingVisible = await page.locator('.modal__panel--onboarding').isVisible().catch(() => false);
  check('แสดง onboarding ครั้งแรก', onboardingVisible);
  if (onboardingVisible) await page.locator('.modal__panel--onboarding .btn--primary').click();
  await shot(page, 'desktop-1440x900.png');

  const runeCount = await page.locator('.rune-card').count();
  check('คลังรูนมี 30 การ์ด', runeCount === 30, `พบ ${runeCount}`);

  const glyphCount = await page.locator('.rune-card .rune-card__glyph svg').count();
  check('ทุกการ์ดมี glyph SVG', glyphCount === 30, `พบ ${glyphCount}`);

  /* ---------- build a spell ---------- */
  await addRune(page, 'fire');
  await addRune(page, 'orb');
  await addRune(page, 'burst');
  const filledSlots = await page.locator('.slot--filled').count();
  check('วางรูนได้ 3 ช่อง', filledSlots === 3, `พบ ${filledSlots}`);
  await shot(page, 'desktop-slots-filled.png');

  /* ---------- draw the circle and cast ---------- */
  await drawCircle(page);
  await page.waitForSelector('.result--success', { timeout: 8000 });
  const spellName = (await page.locator('.result__name').first().textContent())?.trim() ?? '';
  check('วาดวงเวทแล้วร่ายสำเร็จ', spellName.length > 0, `ชื่อคาถา: ${spellName}`);

  const statCount = await page.locator('.stat').count();
  check('แสดงค่าสถานะครบ 5 แท่ง', statCount === 5, `พบ ${statCount}`);

  const statusChips = await page.locator('.target__statuses .status-chip').count();
  check('เป้าได้รับสถานะจากคาถา', statusChips > 0, `พบ ${statusChips} สถานะ`);
  await page.waitForTimeout(900);
  await shot(page, 'desktop-cast-result.png');

  /* ---------- failure path ---------- */
  await page.locator('.slots .btn--ghost').click(); // ล้างช่อง
  await addRune(page, 'fire');
  await addRune(page, 'ice');
  await page.locator('.magic-circle__fast-cast').click();
  await page.waitForSelector('.result--failure', { timeout: 6000 });
  const failureMsg = (await page.locator('.result__failure-msg').textContent())?.trim() ?? '';
  check('สูตรผิดแสดงความล้มเหลวพร้อมเหตุผล', failureMsg.length > 0, failureMsg);
  await shot(page, 'desktop-failure.png');

  /* ---------- reset target keeps runes ---------- */
  await page.locator('.target .btn--ghost').click();
  const slotsAfterReset = await page.locator('.slot--filled').count();
  check('คืนสภาพเป้าไม่ล้างรูน', slotsAfterReset === 2, `เหลือ ${slotsAfterReset} ช่อง`);

  const clearedStatuses = await page.locator('.target__statuses .status-chip').count();
  check('คืนสภาพเป้าแล้วสถานะกลับเป็นค่าเริ่มต้น', clearedStatuses === 0, `เหลือ ${clearedStatuses}`);

  /* ---------- save to spellbook ---------- */
  await page.locator('.slots .btn--ghost').click();
  await addRune(page, 'water');
  await addRune(page, 'lightning');
  await addRune(page, 'chain');
  await page.locator('.magic-circle__fast-cast').click();
  await page.waitForSelector('.result--success', { timeout: 6000 });
  await page.locator('.result__actions .btn--primary').click();
  await page.waitForSelector('.modal__panel--save', { timeout: 5000 });
  await page.locator('.modal__panel--save .input').fill('พายุต่อเนื่องทดสอบ');
  await page.locator('.modal__panel--save .btn--primary').click();
  await page.waitForTimeout(400);
  const savedCount = (await page.locator('.topbar__stat').nth(1).textContent())?.trim() ?? '';
  check('บันทึกคาถาลงสมุดเวทได้', savedCount.includes('1'), savedCount);

  /* ---------- spellbook dialog ---------- */
  await page.locator('.topbar__actions .btn--gold').click();
  await page.waitForSelector('.modal__panel--book');
  const bookEntries = await page.locator('.book-entry').count();
  check('สมุดเวทแสดงรายการที่บันทึก', bookEntries === 1, `พบ ${bookEntries}`);
  await shot(page, 'desktop-spellbook.png');
  await page.locator('.modal__panel--book .modal__close').click();

  /* ---------- share code roundtrip ---------- */
  await page.locator('.result__actions .btn--ghost').click();
  await page.waitForSelector('.modal__panel--share');
  const shareCode = (await page.locator('[data-testid="share-code"]').textContent())?.trim() ?? '';
  check('สร้างรหัสแชร์ได้', shareCode.startsWith('SPS1.'), shareCode.slice(0, 28) + '…');
  await shot(page, 'desktop-share.png');
  await page.locator('.modal__panel--share .modal__close').click();

  /* ---------- import a shared code from the spellbook ---------- */
  await page.locator('.slots .btn--ghost').click();
  await page.locator('.topbar__actions .btn--gold').click();
  await page.locator('.book-entry__actions button', { hasText: 'แชร์' }).first().click();
  await page.waitForSelector('.modal__panel--share');
  await page.locator('.tab').nth(1).click();
  await page.locator('.modal__panel--share .textarea').fill(shareCode);
  await page.waitForSelector('.share-result.is-ok', { timeout: 5000 });
  check('นำเข้ารหัสที่ถูกต้องได้', true);
  await page.locator('.modal__panel--share .btn--primary').click();
  await page.waitForTimeout(300);
  const importedSlots = await page.locator('.slot--filled').count();
  check('นำเข้าสูตรแล้วรูนขึ้นโต๊ะครบ 3 ช่อง', importedSlots === 3, `พบ ${importedSlots}`);

  /* ---------- corrupt share code is rejected ---------- */
  await page.locator('.topbar__actions .btn--gold').click();
  await page.locator('.book-entry__actions button', { hasText: 'แชร์' }).first().click();
  await page.locator('.tab').nth(1).click();
  await page.locator('.modal__panel--share .textarea').fill('SPS1.abc.def');
  await page.waitForSelector('.share-result.is-bad', { timeout: 5000 });
  check('ปฏิเสธรหัสที่เสียหายโดยไม่ crash', true);
  await page.locator('.modal__panel--share .modal__close').click();

  /* ---------- persistence across reload ---------- */
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.app');
  const persistedCount = (await page.locator('.topbar__stat').nth(1).textContent())?.trim() ?? '';
  check('รีเฟรชแล้วสมุดเวทยังอยู่', persistedCount.includes('1'), persistedCount);
  const unlockedText = (await page.locator('.topbar__stat').nth(0).textContent())?.trim() ?? '';
  check('รีเฟรชแล้วรูนที่ปลดล็อกยังอยู่', /2[1-9]|30/.test(unlockedText), unlockedText);

  /* ---------- keyboard cast ---------- */
  await page.locator('.rune-card[data-rune="earth"] .rune-card__add').click();
  await page.locator('.rune-card[data-rune="shield"] .rune-card__add').click();
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await page.keyboard.press('Enter');
  await page.waitForSelector('.result--success', { timeout: 6000 });
  check('กด Enter เพื่อร่ายได้ (accessible cast)', true);

  /* ---------- no overflow at desktop ---------- */
  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  check('ไม่มีการล้นแนวนอนที่ 1440px', desktopOverflow <= 0, `overflow ${desktopOverflow}px`);

  /* ---------- responsive sweep ---------- */
  for (const [w, h, name] of [
    [1366, 768, 'desktop-1366x768.png'],
    [768, 1024, 'tablet-768x1024.png'],
    [390, 844, 'mobile-390x844.png'],
    [360, 800, 'mobile-360x800.png'],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(320);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    check(`ไม่ล้นแนวนอนที่ ${w}×${h}`, overflow <= 1, `overflow ${overflow}px`);
    await shot(page, name);
  }

  /* ---------- mobile flow ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(260);
  const navVisible = await page.locator('.mobile-nav').isVisible();
  check('มือถือมี bottom nav', navVisible);
  await page.locator('.mobile-nav__btn', { hasText: 'คลังรูน' }).click();
  await page.waitForTimeout(420);
  const sheetOpen = await page.locator('.app__library[data-open="true"]').isVisible();
  check('เปิดคลังรูนเป็น bottom sheet ได้', sheetOpen);
  await page.locator('.rune-card[data-rune="wind"] .rune-card__add').click();
  await page.waitForTimeout(320);
  await shot(page, 'mobile-library-sheet.png');
  await page.locator('.library-close').click();
  await page.waitForTimeout(360);
  const benchSlots = await page.locator('.slot--filled').count();
  check('แตะเพิ่มรูนบนมือถือแล้วขึ้นโต๊ะ', benchSlots >= 3, `พบ ${benchSlots}`);
  await shot(page, 'mobile-bench.png');

  /* ---------- reduced motion ---------- */
  const rmContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const rmPage = await rmContext.newPage();
  await rmPage.goto(BASE_URL, { waitUntil: 'networkidle' });
  await rmPage.waitForSelector('.app');
  const motionAttr = await rmPage.evaluate(() => document.documentElement.dataset.motion);
  check('เคารพ prefers-reduced-motion', motionAttr === 'reduced', String(motionAttr));
  await rmPage.screenshot({ path: path.join(SHOTS, 'desktop-reduced-motion.png') });
  await rmContext.close();

  /* ---------- console health ---------- */
  check('ไม่มี console error', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  check('ไม่มี runtime page error', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));

  await browser.close();

  console.log('\n──────── summary ────────');
  console.log(`${results.length - failures}/${results.length} checks passed`);
  if (failures > 0) {
    console.log('\nFailed checks:');
    for (const r of results.filter((x) => !x.ok)) console.log(` - ${r.name} ${r.detail}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('QA harness crashed:', error);
  process.exitCode = 1;
});
