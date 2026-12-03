import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { PENGLAI_STOPS, WALK_ORIGIN, WALK_SPAWN } from '../../src/world/landmarks/hanyuan-walk.ts';

if (!process.env.BROWSER_DIST) throw new Error('BROWSER_DIST 必须指向解压后的 Viewer 发布包');
const dist = resolve(process.env.BROWSER_DIST);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
});

async function open(mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 960, height: 640 },
    isMobile: mobile, hasTouch: mobile,
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('http://viewer.test/**', async (route) => {
    const name = new URL(route.request().url()).pathname;
    if (name === '/assets.config.json') return route.fulfill({ json: { scenes: {} } });
    const path = resolve(dist, `.${name === '/' ? '/index.html' : name}`);
    if (!path.startsWith(`${dist}${sep}`)) return route.abort();
    await route.fulfill({ path });
  });
  await page.goto('http://viewer.test/?q=low&activity=0');
  await page.waitForFunction(() => window.__CHANGAN__?.ready);
  assert.equal(await page.locator('#walk-enter').isVisible(), false);
  await page.evaluate(() => window.__CHANGAN__.setView('palace', true));
  const before = await overview(page);
  if (mobile) await page.locator('#walk-enter').tap();
  else await page.locator('#walk-enter').click();
  assert.equal(await page.locator('#ground-walk').isVisible(), true);
  assert(await page.evaluate(() => {
    const { camera, controls } = window.__CHANGAN__;
    return !controls.enabled && camera.position.y > 1.6 && camera.position.y < 2;
  }));
  return { page, before, errors };
}

const overview = (page) => page.evaluate(() => {
  const { camera, controls } = window.__CHANGAN__;
  return [...camera.position, ...controls.target, camera.fov, camera.near];
});
const rotation = (page) => page.evaluate(() => window.__CHANGAN__.camera.quaternion.toArray());
async function verifyReturn(page, before) {
  await page.locator('#ground-walk').waitFor({ state: 'hidden' });
  assert((await overview(page)).every((value, i) => Math.abs(value - before[i]) < 1e-6));
}

async function walkTo(page, key, axis, local, sign) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ axis, goal, sign }) =>
      sign * (window.__CHANGAN__.camera.position[axis] - goal) >= 0,
    { axis, goal: WALK_ORIGIN[axis] + local, sign });
  } catch (error) {
    throw new Error(`步行未达到 ${axis}=${local}，相机：${(await overview(page)).slice(0, 3)}`, { cause: error });
  } finally {
    await page.keyboard.up(key);
  }
}

try {
  const { page, before, errors } = await open(false);
  if (process.env.WALK_SHOTS) await page.screenshot({ path: resolve(process.env.WALK_SHOTS, 'court.png') });
  // 不设定相机点位；沿现有台阶每个折点用键盘连续走到殿前。
  for (const segment of [
    ['w', 'z', 84.8, -1], ['d', 'x', 103.8, 1], ['w', 'z', 62.2, -1], ['a', 'x', 88.2, -1], ['w', 'z', 50.2, -1],
    ['a', 'x', 80.2, -1], ['w', 'z', 36.2, -1], ['a', 'x', 72.2, -1], ['w', 'z', 16.2, -1],
    ['a', 'x', 58.2, -1], ['s', 'z', 34.8, 1], ['a', 'x', 0.6, -1],
  ]) await walkTo(page, ...segment);
  assert(await page.evaluate(() => window.__CHANGAN__.camera.position.y > 17));
  if (process.env.WALK_SHOTS) await page.screenshot({ path: resolve(process.env.WALK_SHOTS, 'terrace.png') });
  const facing = await rotation(page);
  await page.mouse.move(480, 320);
  await page.mouse.down();
  await page.mouse.move(750, 330, { steps: 4 });
  await page.mouse.up();
  assert.notDeepEqual(await rotation(page), facing);
  await page.keyboard.press('Escape');
  await verifyReturn(page, before);
  await page.locator('#walk-enter').click();
  for (const segment of [
    ['w', 'z', 85, -1], ['d', 'x', 166, 1], ['w', 'z', -53.7, -1],
    ['a', 'x', 0.9, -1], ['w', 'z', -64.5, -1],
  ]) await walkTo(page, ...segment);
  assert.match(await page.locator('#walk-direction').textContent(), /宣政殿.*东侧门/);
  if (process.env.WALK_SHOTS) await page.screenshot({ path: resolve(process.env.WALK_SHOTS, 'xuanzheng.png') });
  for (const segment of [
    ['d', 'x', 79, 1], ['w', 'z', -107.5, -1], ['a', 'x', 0.9, -1], ['w', 'z', -129.5, -1],
  ]) await walkTo(page, ...segment);
  assert.match(await page.locator('#walk-direction').textContent(), /紫宸殿.*东侧门/);
  for (const segment of [
    ['d', 'x', 79, 1], ['w', 'z', -171.6, -1], ['a', 'x', 17.2, -1], ['w', 'z', -231.9, -1],
  ]) await walkTo(page, ...segment);
  assert.match(await page.locator('#walk-direction').textContent(), /太液池/);
  await walkTo(page, 'd', 'x', PENGLAI_STOPS[1].x - 1, 1);
  assert.equal(await page.locator('#walk-direction').textContent(), '蓬莱亭');
  await walkTo(page, 'a', 'x', PENGLAI_STOPS[0].x - 0.2, -1);
  await page.keyboard.press('Escape');
  await verifyReturn(page, before);
  await page.evaluate(() => window.__CHANGAN__.setView('taiye', true));
  const lakeOverview = await overview(page);
  await page.locator('#walk-enter').click();
  assert.match(await page.locator('#walk-direction').textContent(), /太液池与后苑/);
  if (process.env.WALK_SHOTS) await page.screenshot({ path: resolve(process.env.WALK_SHOTS, 'taiye-shore.png') });
  await page.keyboard.down('w');
  try {
    await page.waitForFunction((x) => window.__CHANGAN__.camera.position.x >= x,
      WALK_ORIGIN.x + PENGLAI_STOPS[1].x - 1);
  } finally {
    await page.keyboard.up('w');
  }
  assert.equal(await page.locator('#walk-direction').textContent(), '蓬莱亭');
  if (process.env.WALK_SHOTS) await page.screenshot({ path: resolve(process.env.WALK_SHOTS, 'penglai.png') });
  await page.keyboard.down('s');
  try {
    await page.waitForFunction((x) => window.__CHANGAN__.camera.position.x < x,
      WALK_ORIGIN.x + PENGLAI_STOPS[0].x);
  } finally {
    await page.keyboard.up('s');
  }
  await page.locator('#walk-exit').click();
  await verifyReturn(page, lakeOverview);
  assert.deepEqual(errors, []);
  console.log('桌面：走完龙尾道、经宣政紫宸两院东门、太液池登岛往返、恢复俯览');
  await page.close();

  const phone = await open(true);
  if (process.env.WALK_SHOTS) await phone.page.screenshot({ path: resolve(process.env.WALK_SHOTS, 'phone.png') });
  const cdp = await phone.page.context().newCDPSession(phone.page);
  const stick = await phone.page.locator('#walk-stick').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: stick.x + stick.width / 2, y: stick.y + 10 }],
  });
  await phone.page.waitForFunction((goal) => window.__CHANGAN__.camera.position.z < goal,
    WALK_ORIGIN.z + WALK_SPAWN.z - 1);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const direction = await rotation(phone.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 260, y: 400 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 325, y: 420 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.notDeepEqual(await rotation(phone.page), direction);
  await phone.page.waitForFunction(() => window.__CHANGAN__.stats.idle);
  await phone.page.locator('#walk-exit').tap();
  await verifyReturn(phone.page, phone.before);
  assert.deepEqual(phone.errors, []);
  console.log('手机：摇杆移动、拖动转头、按钮恢复俯览');
} finally {
  await browser.close();
}
