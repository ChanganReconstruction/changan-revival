import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

if (!process.env.BROWSER_DIST) throw new Error('BROWSER_DIST 必须指向解压后的 Viewer 发布包');
const dist = resolve(process.env.BROWSER_DIST);
const shots = process.env.ACTIVITY_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
});

async function open(options, query = '') {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('http://viewer.test/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/assets.config.json') return route.fulfill({ json: { scenes: {} } });
    const path = resolve(dist, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!path.startsWith(`${dist}${sep}`)) return route.abort();
    await route.fulfill({ path });
  });
  await page.goto(`http://viewer.test/?q=low&${query}`);
  await page.waitForFunction(() => window.__CHANGAN__?.ready);
  await page.locator('#loading').waitFor({ state: 'hidden' });
  return { page, errors };
}

const stats = (page) => page.evaluate(() => ({ ...window.__CHANGAN__.stats }));
const screenshot = (page, name) => shots && page.screenshot({ path: resolve(shots, `${name}.png`) });
const actorGroup = '全城动态 · 行人车马与曲江舟船';
try {
  const { page, errors } = await open({ viewport: { width: 1120, height: 760 } }, 'hour=day');
  const first = await stats(page);
  assert(first.activeActors > 1000);
  const version = await page.evaluate((name) =>
    window.__CHANGAN__.scene.getObjectByName(name).children[0].instanceMatrix.version, actorGroup);
  await page.waitForFunction(({ name, previous }) =>
    window.__CHANGAN__.scene.getObjectByName(name).children[0].instanceMatrix.version > previous + 2,
  { name: actorGroup, previous: version });
  const animated = await stats(page);
  assert(animated.renderedFrames > first.renderedFrames);
  assert.equal(animated.vegetationUploads, first.vegetationUploads);
  assert.equal(animated.shadowUpdates, first.shadowUpdates);
  await screenshot(page, 'activity-city');
  for (const [view, minimum, boats] of [['market', 60, false], ['eastMarket', 60, false],
    ['danfengStreet', 20, false], ['lake', 20, true]]) {
    const before = (await stats(page)).renderedFrames;
    await page.evaluate((id) => window.__CHANGAN__.setView(id, true), view);
    await page.waitForFunction(({ min, frames, name, boat }) => {
      const api = window.__CHANGAN__;
      const pools = api.scene.getObjectByName(name).children;
      return api.stats.renderedFrames > frames && api.stats.activeActors >= min
        && pools.every((m) => m.count <= m.instanceMatrix.count) && (!boat || pools[4].count > 0);
    }, { min: minimum, frames: before, name: actorGroup, boat: boats });
    await screenshot(page, `activity-${view}`);
  }
  const day = (await stats(page)).activeActors;
  await page.evaluate(() => window.__CHANGAN__.setHour('night'));
  await page.waitForFunction(({ name, count }) => window.__CHANGAN__.stats.activeActors < count
    && window.__CHANGAN__.scene.getObjectByName(name).children[4].count === 0, { name: actorGroup, count: day });
  await page.locator('button[data-panel="settings"]').click();
  await page.locator('#toggle-activity').click();
  await page.waitForFunction(() => window.__CHANGAN__.stats.activeActors === 0 && window.__CHANGAN__.stats.idle);
  assert.deepEqual(errors, []);
  await page.close();

  const phone = await open({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  assert.equal(await phone.page.locator('#toggle-activity').getAttribute('aria-pressed'), 'false');
  assert.equal((await stats(phone.page)).activeActors, 0);
  await phone.page.locator('button[data-panel="settings"]').tap();
  await phone.page.locator('#toggle-activity').tap();
  await phone.page.waitForFunction(() => window.__CHANGAN__.stats.activeActors > 0);
  assert.deepEqual(phone.errors, []);
  console.log('全城行旅、两市、丹凤门、曲江、昼夜、停绘及手机设置通过');
} finally {
  await browser.close();
}
