import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.E2E_PORT) || 8791;
const base = `http://127.0.0.1:${port}`;
const dbBase = join(root, 'data', 'e2e-test');
const browserErrors = [];
let serverLog = '';

function log(step) {
  console.log(`✓ ${step}`);
}

function cleanupDatabase() {
  for (const file of [dbBase, `${dbBase}-wal`, `${dbBase}-shm`]) {
    rmSync(file, { force: true });
  }
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error('没有找到 Chrome 或 Chromium。请设置 CHROME_PATH 后重试 test:e2e。');
  }
  return found;
}

async function waitForHealth() {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 150));
  }
  throw new Error(`测试服务没有在 15 秒内启动。\n${serverLog}`);
}

async function visible(locator, label, timeout = 8000) {
  try {
    await locator.waitFor({ state: 'visible', timeout });
    return locator;
  } catch {
    throw new Error(`等待元素可见超时：${label}`);
  }
}

async function toast(page, text) {
  await visible(page.locator('.toast', { hasText: text }), `提示「${text}」`);
}

async function until(check, label, timeout = 8000) {
  const deadline = Date.now() + timeout;
  let lastError;
  while (Date.now() < deadline) {
    try {
      if (await check()) return;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 80));
  }
  throw new Error(`等待条件超时：${label}${lastError ? `（${lastError.message}）` : ''}`);
}

async function noOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth,
    `${label} 出现横向溢出：${metrics.scrollWidth} > ${metrics.innerWidth}`,
  );
}

function attachErrorListeners(page, label) {
  page.on('pageerror', (error) => browserErrors.push(`[${label}] pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      const location = message.location();
      browserErrors.push(
        `[${label}] console: ${message.text()} @ ${location.url || 'unknown'}`,
      );
    }
  });
  page.on('response', (response) => {
    if (response.status() >= 400) {
      browserErrors.push(`[${label}] HTTP ${response.status()}: ${response.url()}`);
    }
  });
}

const seed = spawnSync(
  process.execPath,
  ['--import', 'tsx', 'server/seed.ts', '--reset'],
  {
    cwd: root,
    env: { ...process.env, DATABASE_PATH: dbBase },
    encoding: 'utf8',
  },
);
if (seed.status !== 0) {
  throw new Error(`准备测试数据失败：\n${seed.stdout}\n${seed.stderr}`);
}

const server = spawn(process.execPath, ['dist/server-build/server/index.js'], {
  cwd: root,
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(port),
    DATABASE_PATH: dbBase,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout.on('data', (chunk) => {
  serverLog += chunk.toString();
});
server.stderr.on('data', (chunk) => {
  serverLog += chunk.toString();
});

let browser;
let desktopContext;
let mobileContext;
let narrowContext;

try {
  await waitForHealth();
  log('测试服务已启动，临时数据库已写入示例数据');

  browser = await chromium.launch({ executablePath: findChrome(), headless: true });
  desktopContext = await browser.newContext({
    viewport: { width: 1366, height: 900 },
    locale: 'zh-CN',
    acceptDownloads: true,
  });
  const page = await desktopContext.newPage();
  attachErrorListeners(page, 'desktop');

  // 1. Dashboard
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  await visible(page.getByRole('heading', { level: 1, name: '往来总览' }), '总览标题');
  assert.match(await page.locator('.sheet-amount').innerText(), /6,100/);
  log('总览加载正常，待回礼总额为 ¥6,100');

  // 2. Create a contact
  await page.locator('.sidebar__nav a[href="/contacts"]').click();
  await page.waitForURL('**/contacts');
  await visible(page.getByRole('heading', { level: 1, name: '人情对象' }), '人情对象标题');
  await page.getByRole('button', { name: '新增对象' }).click();

  let dialog = page.locator('dialog.dialog--modal');
  await visible(dialog.getByRole('heading', { name: '新增人情对象' }), '新增对象弹窗');
  await dialog.getByRole('button', { name: '新增对象' }).click();
  await visible(dialog.locator('#contact-name-error'), '姓名必填错误');
  assert.equal(await dialog.locator('#contact-name-error').innerText(), '请填写姓名。');
  await dialog.locator('#contact-name').fill('测试亲友');
  await dialog.getByRole('button', { name: '同学', exact: true }).click();
  await dialog.locator('#contact-note').fill('端到端测试对象');
  await dialog.getByRole('button', { name: '新增对象' }).click();
  await toast(page, '已新增人情对象');
  await dialog.waitFor({ state: 'detached' });
  await visible(page.locator('.contact-card', { hasText: '测试亲友' }), '新增对象卡片');
  log('新增人情对象、必填校验与成功提示正常');

  // 3. Create a received record on the ledger
  await page.locator('.sidebar__nav a[href="/ledger"]').click();
  await page.waitForURL('**/ledger');
  await visible(page.getByRole('heading', { level: 1, name: '礼簿' }), '礼簿标题');
  await visible(page.locator('.ledger-table tbody tr').first(), '礼簿数据行');
  await page.getByRole('button', { name: '记一笔', exact: true }).click();

  dialog = page.locator('dialog.dialog--modal');
  await visible(dialog.getByRole('heading', { name: '记一笔往来' }), '记账弹窗');
  await dialog.locator('#record-contact').selectOption({ label: '测试亲友 · 同学' });
  await dialog.locator('#record-amount').fill('888');
  await dialog.getByRole('button', { name: '婚礼', exact: true }).click();
  await dialog.locator('#record-note').fill('E2E 收礼');
  await dialog.getByRole('button', { name: '记下这笔' }).click();
  await toast(page, '已记下收礼');
  await dialog.waitFor({ state: 'detached' });

  const receivedRow = page.locator('.ledger-table tbody tr', { hasText: '测试亲友' });
  await visible(receivedRow, '新增收礼记录');
  assert.match(await receivedRow.innerText(), /\+¥888\.00/);
  assert.match(await page.locator('.ledger-summary__count').innerText(), /共\s*35\s*笔/);
  log('记收礼成功，礼簿出现 +¥888.00，共 35 笔');

  await page.getByRole('button', { name: '记一笔', exact: true }).click();
  dialog = page.locator('dialog.dialog--modal');
  await visible(dialog.getByRole('heading', { name: '记一笔往来' }), '第二笔记账弹窗');
  await dialog.locator('.direction-option--given').click();
  await dialog.locator('#record-contact').selectOption({ label: '测试亲友 · 同学' });
  await dialog.locator('#record-amount').fill('600');
  await dialog.getByRole('button', { name: '乔迁', exact: true }).click();
  await dialog.locator('#record-note').fill('E2E 回礼');
  await dialog.getByRole('button', { name: '记下这笔' }).click();
  await toast(page, '已记下送礼');
  await dialog.waitFor({ state: 'detached' });
  await visible(
    page.locator('.ledger-table tbody tr', { hasText: '测试亲友' }).filter({ hasText: '−¥600.00' }),
    '新增送礼记录',
  );
  assert.match(await page.locator('.ledger-summary__count').innerText(), /共\s*36\s*笔/);
  log('记送礼成功，测试对象累计收礼 ¥888.00、送礼 ¥600.00');

  // 4. Export CSV via the real download flow
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('a.btn', { hasText: '导出 CSV' }).click(),
  ]);
  assert.equal(download.suggestedFilename(), 'lishang-ledger-all.csv');
  const csvPath = join(tmpdir(), 'lishang-e2e-export.csv');
  await download.saveAs(csvPath);
  const csvBuffer = readFileSync(csvPath);
  assert.deepEqual([...csvBuffer.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  const csvText = csvBuffer.toString('utf8');
  assert.ok(csvText.includes('日期,类型,对象,关系,事由,金额(元),备注'));
  assert.ok(csvText.includes('测试亲友'));
  log('CSV 下载成功，文件带 UTF-8 BOM、表头与新增记录');

  // 5. Search, edit, verify persistence
  await page.getByRole('searchbox', { name: '搜索往来记录' }).fill('测试亲友');
  await page.waitForFunction(
    () => document.querySelectorAll('.ledger-table tbody tr').length === 2,
    undefined,
    { timeout: 8000 },
  );
  const givenRow = page.locator('.ledger-table tbody tr', { hasText: '−¥600.00' });
  await visible(givenRow, '送礼记录');
  await givenRow.getByRole('button', { name: /编辑 测试亲友/ }).click();
  dialog = page.locator('dialog.dialog--modal');
  await visible(dialog.getByRole('heading', { name: '编辑往来' }), '编辑弹窗');
  assert.equal(await dialog.locator('#record-amount').inputValue(), '600');
  await dialog.locator('#record-amount').fill('700');
  await dialog.getByRole('button', { name: '保存修改' }).click();
  await toast(page, '修改已保存');
  await dialog.waitFor({ state: 'detached' });
  await visible(page.locator('.ledger-table tbody tr', { hasText: '−¥700.00' }), '修改后的金额');
  log('搜索与编辑成功，送礼金额由 ¥600.00 改为 ¥700.00');

  // 6. Reciprocity reflects the new balance and survives a refresh
  await page.locator('.sidebar__nav a[href="/reciprocity"]').click();
  await page.waitForURL('**/reciprocity');
  await visible(page.getByRole('heading', { level: 1, name: '待回礼' }), '待回礼标题');
  let testRankRow = page.locator('.rank-row', { hasText: '测试亲友' });
  await visible(testRankRow, '待回礼列表中的测试亲友');
  assert.match(await testRankRow.innerText(), /¥188/);
  assert.match(await page.locator('.reciprocity-band__amount').innerText(), /6,288/);
  await page.reload({ waitUntil: 'networkidle' });
  testRankRow = page.locator('.rank-row', { hasText: '测试亲友' });
  await visible(testRankRow, '刷新后的待回礼记录');
  assert.match(await testRankRow.innerText(), /¥188/);
  log('待回礼自动更新为 ¥188，刷新页面后数据仍在');

  // 7. Return a gift from the reciprocity page using the prefilled amount
  await testRankRow.getByRole('button', { name: '为 测试亲友 记一笔回礼' }).click();
  dialog = page.locator('dialog.dialog--modal');
  await visible(dialog.getByRole('heading', { name: '记一笔往来' }), '回礼弹窗');
  assert.equal(await dialog.locator('#record-amount').inputValue(), '188');
  assert.equal(
    await dialog.locator('.direction-option--given').getAttribute('aria-pressed'),
    'true',
  );
  await dialog.locator('#record-amount').fill('200');
  await dialog.getByRole('button', { name: '记下这笔' }).click();
  await toast(page, '已记下送礼');
  await dialog.waitFor({ state: 'detached' });
  await page.waitForFunction(
    () => !document.querySelector('.pending-rank')?.textContent?.includes('测试亲友'),
    undefined,
    { timeout: 8000 },
  );
  log('待回礼预填回礼成功，多送 ¥12 后该对象移出待回礼清单（送出多于收回）');

  // 8. Delete the test records and object
  await page.locator('.sidebar__nav a[href="/ledger"]').click();
  await page.waitForURL('**/ledger');
  await visible(page.locator('.ledger-table tbody tr').first(), '礼簿数据行');
  await page.getByRole('searchbox', { name: '搜索往来记录' }).fill('测试亲友');
  await page.waitForFunction(
    () => document.querySelectorAll('.ledger-table tbody tr').length === 3,
    undefined,
    { timeout: 8000 },
  );
  await page
    .locator('.ledger-table tbody tr', { hasText: '+¥888.00' })
    .getByRole('button', { name: /删除 测试亲友/ })
    .click();
  let confirm = page.locator('dialog.dialog--confirm');
  await visible(confirm.getByRole('heading', { name: '删除这笔往来？' }), '删除记录确认框');
  await confirm.getByRole('button', { name: '删除记录' }).click();
  await toast(page, '记录已删除');
  await confirm.waitFor({ state: 'detached' });
  await page.waitForFunction(
    () => document.querySelectorAll('.ledger-table tbody tr').length === 2,
    undefined,
    { timeout: 8000 },
  );
  assert.equal(
    await page.locator('.ledger-table tbody tr', { hasText: '+¥888.00' }).count(),
    0,
  );
  log('删除收礼记录成功，列表与合计随之更新');

  await page.locator('.sidebar__nav a[href="/contacts"]').click();
  await page.waitForURL('**/contacts');
  await page.getByRole('searchbox', { name: '搜索人情对象' }).fill('测试亲友');
  const testCard = page.locator('.contact-card', { hasText: '测试亲友' });
  await visible(testCard, '需要清理的测试对象');
  await testCard.locator('.contact-card__overlay').click();
  let drawer = page.locator('dialog.dialog--drawer');
  await visible(drawer.getByRole('heading', { name: '测试亲友' }), '对象明细抽屉');
  for (const remaining of [1, 0]) {
    await visible(drawer.locator('.timeline__item').first(), '抽屉中的往来记录');
    await drawer.locator('.timeline__item').first().getByRole('button', { name: '删除' }).click();
    confirm = page.locator('dialog.dialog--confirm');
    await visible(confirm.getByRole('heading', { name: '删除这笔往来？' }), '抽屉删除确认框');
    await confirm.getByRole('button', { name: '删除记录' }).click();
    await confirm.waitFor({ state: 'detached' });
    await until(
      async () => (await drawer.locator('.timeline__item').count()) === remaining,
      `抽屉剩余往来记录数变为 ${remaining}`,
    );
  }
  await visible(drawer.locator('.drawer-empty'), '抽屉空状态');
  const deleteContactButton = drawer.getByRole('button', { name: '删除对象' });
  await visible(deleteContactButton, '可用的删除对象按钮');
  assert.equal(await deleteContactButton.isEnabled(), true);
  await deleteContactButton.click();
  confirm = page.locator('dialog.dialog--confirm');
  await visible(confirm.getByRole('heading', { name: '删除这位人情对象？' }), '删除对象确认框');
  await confirm.getByRole('button', { name: '删除对象' }).click();
  await toast(page, '对象已删除');
  await drawer.waitFor({ state: 'detached' });
  await visible(page.locator('.empty-state', { hasText: '没有找到匹配的对象' }), '对象搜索空状态');
  log('在明细抽屉中删除最后一笔记录后，成功删除测试对象并回到空状态');

  // 9. Branded 404 with a way back
  await page.goto(`${base}/this-page-does-not-exist`, { waitUntil: 'networkidle' });
  await visible(page.getByRole('heading', { name: '这页账，翻不到了' }), '404 页面');
  await page.getByRole('link', { name: '回到总览' }).click();
  await page.waitForURL(`${base}/`);
  await visible(page.getByRole('heading', { level: 1, name: '往来总览' }), '从 404 回到总览');
  log('自定义 404 页面与返回总览路径正常');

  // 10. Mobile and narrow viewport checks
  mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
  });
  const mobile = await mobileContext.newPage();
  attachErrorListeners(mobile, 'mobile-390');
  for (const [route, heading] of [
    ['/', '往来总览'],
    ['/ledger', '礼簿'],
    ['/contacts', '人情对象'],
    ['/reciprocity', '待回礼'],
  ]) {
    await mobile.goto(`${base}${route}`, { waitUntil: 'networkidle' });
    await visible(mobile.getByRole('heading', { level: 1, name: heading }), `移动端 ${heading}`);
    await noOverflow(mobile, `390px ${route}`);
  }
  await mobile.locator('.bottom-nav__fab').click();
  dialog = mobile.locator('dialog.dialog--modal');
  await visible(dialog.getByRole('heading', { name: '记一笔往来' }), '移动端记账弹窗');
  await dialog.locator('#record-amount').fill('12.345');
  await dialog.locator('#record-contact').selectOption({ index: 1 });
  await dialog.getByRole('button', { name: '记下这笔' }).click();
  await visible(dialog.locator('#record-amount-error'), '移动端金额校验');
  assert.match(await dialog.locator('#record-amount-error').innerText(), /最多保留两位小数/);
  await dialog.getByRole('button', { name: '关闭' }).click();
  await dialog.waitFor({ state: 'detached' });
  await mobile.goto(`${base}/contacts`, { waitUntil: 'networkidle' });
  await mobile.locator('.contact-card__overlay').first().click();
  drawer = mobile.locator('dialog.dialog--drawer');
  await visible(drawer.getByRole('heading', { name: '孙雅琴' }), '移动端明细抽屉');
  await noOverflow(mobile, '390px 明细抽屉');
  await drawer.getByRole('button', { name: '关闭明细' }).click();
  await drawer.waitFor({ state: 'detached' });
  log('390px 移动端四个页面、底部新增弹窗与明细抽屉均正常且无横向溢出');

  narrowContext = await browser.newContext({
    viewport: { width: 320, height: 720 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
  });
  const narrow = await narrowContext.newPage();
  attachErrorListeners(narrow, 'mobile-320');
  for (const [route, heading] of [
    ['/', '往来总览'],
    ['/ledger', '礼簿'],
    ['/contacts', '人情对象'],
    ['/reciprocity', '待回礼'],
  ]) {
    await narrow.goto(`${base}${route}`, { waitUntil: 'networkidle' });
    await visible(narrow.getByRole('heading', { level: 1, name: heading }), `320px ${heading}`);
    await noOverflow(narrow, `320px ${route}`);
  }
  log('320px 窄屏下四个页面无横向溢出');

  assert.deepEqual(browserErrors, [], `浏览器出现错误：\n${browserErrors.join('\n')}`);
  console.log('\nE2E 全部通过，浏览器控制台没有错误。');
} catch (error) {
  console.error('\nE2E 失败：', error instanceof Error ? error.message : error);
  if (browserErrors.length > 0) {
    console.error(`浏览器错误：\n${browserErrors.join('\n')}`);
  }
  if (serverLog.trim()) {
    console.error(`服务端日志：\n${serverLog.trim()}`);
  }
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => undefined);
  if (server.exitCode === null) {
    server.kill('SIGTERM');
    await new Promise((resolveWait) => {
      const timer = setTimeout(() => {
        server.kill('SIGKILL');
        resolveWait();
      }, 3000);
      server.once('exit', () => {
        clearTimeout(timer);
        resolveWait();
      });
    });
  }
  cleanupDatabase();
}
