import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

mkdirSync('screenshots', { recursive: true });
const base = process.env.BASE_URL || 'http://127.0.0.1:8787';
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});

const errors = [];
async function newPage(viewport, isMobile = false) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile,
    hasTouch: isMobile,
    locale: 'zh-CN',
  });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`[console] ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`[pageerror] ${error.message}`));
  return { context, page };
}

async function settle(page) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(900);
}

const desktop = await newPage({ width: 1440, height: 1000 });
await desktop.page.goto(`${base}/`);
await settle(desktop.page);
await desktop.page.screenshot({ path: 'screenshots/dashboard-desktop.png', fullPage: true });

await desktop.page.goto(`${base}/ledger`);
await settle(desktop.page);
await desktop.page.screenshot({ path: 'screenshots/ledger-desktop.png', fullPage: true });

await desktop.page.goto(`${base}/contacts`);
await settle(desktop.page);
await desktop.page.screenshot({ path: 'screenshots/contacts-desktop.png', fullPage: true });

await desktop.page.goto(`${base}/reciprocity`);
await settle(desktop.page);
await desktop.page.screenshot({ path: 'screenshots/reciprocity-desktop.png', fullPage: true });

await desktop.page.goto(`${base}/`);
await settle(desktop.page);
await desktop.page.getByRole('button', { name: '记一笔', exact: true }).first().click();
await desktop.page.waitForTimeout(500);
await desktop.page.screenshot({ path: 'screenshots/record-modal-desktop.png' });
await desktop.page.keyboard.press('Escape');
await desktop.page.waitForTimeout(300);

await desktop.page.goto(`${base}/contacts`);
await settle(desktop.page);
await desktop.page.locator('.contact-card__overlay').first().click();
await desktop.page.waitForTimeout(600);
await desktop.page.screenshot({ path: 'screenshots/contact-drawer-desktop.png' });
await desktop.context.close();

const mobile = await newPage({ width: 390, height: 844 }, true);
for (const [name, path] of [
  ['dashboard', '/'],
  ['ledger', '/ledger'],
  ['contacts', '/contacts'],
  ['reciprocity', '/reciprocity'],
]) {
  await mobile.page.goto(`${base}${path}`);
  await settle(mobile.page);
  await mobile.page.screenshot({ path: `screenshots/${name}-mobile.png`, fullPage: true });
}

await mobile.page.goto(`${base}/`);
await settle(mobile.page);
await mobile.page.screenshot({ path: 'screenshots/dashboard-mobile-top.png' });
await mobile.page.screenshot({ path: 'screenshots/dashboard-mobile.png', fullPage: true });
await mobile.page.getByRole('button', { name: '记一笔往来' }).last().click();
await mobile.page.waitForTimeout(500);
await mobile.page.screenshot({ path: 'screenshots/record-modal-mobile.png' });
await mobile.page.keyboard.press('Escape');
await mobile.page.waitForTimeout(300);
await mobile.page.goto(`${base}/reciprocity`);
await settle(mobile.page);
await mobile.page.screenshot({ path: 'screenshots/reciprocity-mobile.png', fullPage: true });
await mobile.context.close();

await browser.close();
console.log(errors.length ? `BROWSER ERRORS:\n${errors.join('\n')}` : 'No browser console errors.');
