/** Drives the built game in Chromium with real keyboard, mouse and touch events. */
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from '../../scripts/serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

mkdirSync('test-results', { recursive: true });
const site = await serve('dist');
const browser = await chromium.launch();
const state = (page) => page.evaluate(() => {
  const s = __EZ.scene.session.state;
  return { x: s.x, y: s.y, tick: s.tick, won: s.won, rec: !!s.recording, echoes: s.echoes.length, plates: s.plates, doors: s.doors, level: __EZ.scene.levelIndex };
});
/** Playthroughs step the page clock themselves, so results do not depend on how busy the machine is. Input events stay real. */
const run = (page, ms) => page.clock.runFor(ms);
async function until(page, what, test, maxMs = 5000) {
  for (let t = 0; t < maxMs; t += 50) {
    if (test(await state(page))) return;
    await run(page, 50);
  }
  throw new Error(`timed out waiting for ${what}: ${JSON.stringify(await state(page))}`);
}
/** Steers with a device-specific `setDir(vertical, horizontal)` until the tile centre is reached. */
async function goTo(page, setDir, tx, ty) {
  const gx = tx * 1024 + 512, gy = ty * 1024 + 512;
  for (let i = 0; i < 200; i++) {
    const s = await state(page);
    const dx = Math.abs(gx - s.x) < 200 ? 0 : Math.sign(gx - s.x), dy = Math.abs(gy - s.y) < 200 ? 0 : Math.sign(gy - s.y);
    if (s.won || (!dx && !dy)) { await setDir(0, 0); return; }
    await setDir(Math.sign(dx + dy), Math.sign(dx - dy));
    await run(page, 50);
  }
  const s = await state(page);
  throw new Error(`stuck at ${s.x},${s.y} heading to ${tx},${ty}`);
}
async function solve(page, setDir, echo, shot) {
  await goTo(page, setDir, 3, 1);
  await echo(); await until(page, 'recording', (s) => s.rec);
  await goTo(page, setDir, 1, 1);
  await echo(); await until(page, 'echo', (s) => s.echoes === 1);
  await goTo(page, setDir, 1, 7);
  if (shot) await page.screenshot({ path: shot });
  await goTo(page, setDir, 1, 8);
  await until(page, 'door to open', (s) => s.doors[0]);
  await goTo(page, setDir, 5, 5); await goTo(page, setDir, 6, 4); await goTo(page, setDir, 11, 4);
  await until(page, 'win', (s) => s.won);
  const verdict = await page.evaluate(() => __EZ.verifyReplay(__EZ.scene.session.level, __EZ.scene.session.replay()));
  assert.equal(verdict.ok, true, 'the real run must pass replay verification');
}
async function open(options, { query = '', stepped = false } = {}) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('favicon') && !m.text().includes('404') && page.errors.push(m.text()));
  if (stepped) await page.clock.install({ time: 0 });
  await page.goto(site.url + query);
  await page.waitForFunction(() => window.__EZ?.booted());
  if (stepped) await page.clock.pauseAt(60_000);
  return page;
}
const tests = {
  async 'browser simulation matches Node and Godot hashes'() {
    const page = await open({});
    const cases = JSON.parse(readFileSync('poc/fixtures/parity.json', 'utf8'));
    const got = await page.evaluate((cs) => cs.map((c) => __EZ.hashState(__EZ.simulate(__EZ.compileLevel(c.level), __EZ.decodeInputs(c.inputs)))), cases);
    assert.deepEqual(got, cases.map((c) => c.hashes.at(-1)));
  },
  async 'desktop: keyboard solves chamber 1, then Next loads chamber 2'() {
    const page = await open({ viewport: { width: 960, height: 540 } }, { stepped: true });
    const held = new Set();
    const setDir = async (v, h) => {
      const want = new Set([v < 0 && 'KeyW', v > 0 && 'KeyS', h < 0 && 'KeyA', h > 0 && 'KeyD'].filter(Boolean));
      for (const k of held) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
      for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
    };
    await solve(page, setDir, () => page.keyboard.press('KeyE'), 'test-results/desktop.png');
    await page.screenshot({ path: 'test-results/desktop-win.png' });
    await page.click('[data-r=next]');
    const s = await state(page);
    assert.deepEqual([s.level, s.won, s.echoes], [1, false, 0]);
    assert.deepEqual(page.errors, []);
  },
  async 'HUD buttons: echo, cancel, restart, language'() {
    const page = await open({ viewport: { width: 960, height: 540 } });
    const rec = (v) => page.waitForFunction((x) => !!__EZ.scene.session.state.recording === x, v);
    await page.click('[data-r=echo]'); await rec(true);
    await page.click('[data-r=cancel]'); await rec(false);
    assert.equal((await state(page)).echoes, 0);
    await page.keyboard.down('KeyD'); await page.waitForTimeout(300); await page.keyboard.up('KeyD');
    const moved = await state(page);
    await page.click('[data-r=restart]');
    const s = await state(page);
    assert.ok(s.tick < moved.tick && s.x === 5 * 1024 + 512, 'restart returns to the start');
    await page.click('[data-r=lang]');
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    const [title, restart] = await page.evaluate(() => ['title', 'restart'].map((r) => document.querySelector(`[data-r=${r}]`).getBoundingClientRect().x));
    assert.ok(title > restart, 'layout mirrors in Arabic');
    await page.screenshot({ path: 'test-results/desktop-ar.png' });
    assert.deepEqual(page.errors, []);
  },
  async 'phone landscape: touch stick and echo button solve chamber 1'() {
    const page = await open({ ...devices['Pixel 7 landscape'], deviceScaleFactor: 1 }, { query: '?lang=ar', stepped: true });
    const cdp = await page.context().newCDPSession(page);
    const ox = 300, oy = 200;
    let down = false;
    const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const setDir = async (v, h) => {
      if (!v && !h) { if (down) await send('touchEnd', []); down = false; return; }
      if (!down) { await send('touchStart', [{ x: ox, y: oy, id: 1 }]); down = true; }
      await send('touchMove', [{ x: ox + h * 45, y: oy + v * 45, id: 1 }]);
    };
    await solve(page, setDir, () => page.tap('[data-r=echo]'), 'test-results/phone-ar.png');
    assert.deepEqual(page.errors, []);
  },
  async 'phone portrait: controls stay on screen and do not overlap'() {
    const page = await open(devices['Pixel 7']);
    const vp = page.viewportSize();
    const boxes = await page.evaluate(() => [...document.querySelectorAll('#hud button, .title, .hint')].filter((e) => e.offsetParent && !e.closest('.win')).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
    for (const [l, t, r, b] of boxes) assert.ok(l >= 0 && t >= 0 && r <= vp.width && b <= vp.height, `off screen: ${[l, t, r, b]}`);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], `overlap: ${a} / ${b}`);
    }
    await page.screenshot({ path: 'test-results/phone-portrait.png' });
  },
};
let failed = 0;
// Independent pages, so they run together.
await Promise.all(Object.entries(tests).map(async ([name, fn]) => {
  const t0 = Date.now();
  try { await fn(); console.log(`PASS ${name} (${Date.now() - t0} ms)`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.stack.split('\n').slice(0, 4).join('\n     ')}`); }
}));
await browser.close();
site.close();
process.exit(failed ? 1 : 0);
