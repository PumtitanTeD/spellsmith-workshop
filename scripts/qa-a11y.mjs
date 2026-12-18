/**
 * Accessibility audit with axe-core on the built app.
 *
 *   node scripts/qa-a11y.mjs [baseUrl]
 *
 * Each scenario runs in its own fresh browser context, so it must build the
 * state it needs from scratch. Fails (exit 1) on any serious/critical rule.
 */
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright';

const BASE_URL = process.argv[2] ?? 'http://localhost:4650';
const SEVERITY = new Set(['serious', 'critical']);

async function dismissIntro(page) {
  const start = page.locator('.modal__panel--onboarding .btn--primary');
  if (await start.isVisible().catch(() => false)) {
    await start.click();
    await page.waitForTimeout(150);
  }
}

async function cast(page, runes = ['fire', 'orb', 'burst']) {
  for (const id of runes) {
    await page.locator(`[data-rune="${id}"] .rune-card__add`).click();
  }
  await page.locator('.magic-circle__fast-cast').click();
  await page.waitForSelector('.result--success', { timeout: 8000 });
  await page.waitForTimeout(500);
}

const SCENARIOS = [
  {
    name: 'onboarding ครั้งแรก',
    run: async () => {},
  },
  {
    name: 'โต๊ะเวทว่าง',
    run: async (page) => {
      await dismissIntro(page);
    },
  },
  {
    name: 'หลังร่ายคาถา + สถานะเป้า',
    run: async (page) => {
      await dismissIntro(page);
      await cast(page);
    },
  },
  {
    name: 'สมุดเวท (มีรายการ)',
    run: async (page) => {
      await dismissIntro(page);
      await cast(page);
      await page.locator('.result__actions .btn--primary').click();
      await page.waitForSelector('.modal__panel--save');
      await page.locator('.modal__panel--save .input').fill('คาถาทดสอบ a11y');
      await page.locator('.modal__panel--save .btn--primary').click();
      await page.waitForTimeout(250);
      await page.locator('.topbar__actions .btn--gold').click();
      await page.waitForSelector('.modal__panel--book');
    },
  },
  {
    name: 'หน้าต่างแชร์สูตร',
    run: async (page) => {
      await dismissIntro(page);
      await cast(page);
      await page.locator('.result__actions .btn--ghost').click();
      await page.waitForSelector('.modal__panel--share');
    },
  },
  {
    name: 'มือถือ 390×844 (bottom sheet)',
    viewport: { width: 390, height: 844 },
    run: async (page) => {
      await dismissIntro(page);
      await page.locator('.mobile-nav__btn', { hasText: 'คลังรูน' }).click();
      await page.waitForTimeout(500);
    },
  },
];

let failures = 0;

async function main() {
  const browser = await chromium.launch();

  for (const scenario of SCENARIOS) {
    const context = await browser.newContext({
      viewport: scenario.viewport ?? { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(String(error)));

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('.app');
    await scenario.run(page);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const blocking = results.violations.filter((v) => SEVERITY.has(v.impact ?? ''));
    const minor = results.violations.filter((v) => !SEVERITY.has(v.impact ?? ''));

    if (blocking.length === 0) {
      console.log(`PASS  ${scenario.name} — 0 serious/critical, ${minor.length} minor rule(s)`);
    } else {
      failures += blocking.length;
      console.log(`FAIL  ${scenario.name} — ${blocking.length} serious/critical`);
      for (const violation of blocking) {
        console.log(`   [${violation.impact}] ${violation.id}: ${violation.help}`);
        for (const node of violation.nodes.slice(0, 5)) {
          console.log(`     • ${node.target.join(' ')}`);
        }
      }
    }
    for (const violation of minor) {
      console.log(`   (minor) ${violation.id}: ${violation.nodes.length} node(s)`);
    }
    if (pageErrors.length > 0) {
      console.log(`   (runtime) ${pageErrors.length} page error(s)`);
      failures += 1;
    }

    await context.close();
  }

  await browser.close();
  console.log(failures === 0 ? '\nA11Y OK' : `\nA11Y: ${failures} blocking group(s)`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error('a11y audit crashed:', error);
  process.exitCode = 1;
});
