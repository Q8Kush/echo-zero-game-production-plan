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
  return { x: s.x, y: s.y, tick: s.tick, won: s.won, rec: !!s.recording, echoes: s.echoes.length, plates: s.plates, doors: s.doors, deaths: s.deaths, dead: s.dead, drone: __EZ.hazardPosition(__EZ.scene.session.level.hazards[0], s.hazardClock).x, droneNext: __EZ.hazardPosition(__EZ.scene.session.level.hazards[0], s.hazardClock + 1).x };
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
async function solve(page, setDir, echo, shots) {
  const shot = (name) => page.screenshot({ path: `test-results/${shots}-${name}.png` });
  const record = async () => { await echo(); await until(page, 'recording', (s) => s.rec); };
  const release = async () => { const n = (await state(page)).echoes; await echo(); await until(page, 'echo', (s) => s.echoes === n + 1); };
  await shot('1-start');
  await goTo(page, setDir, 4, 1);
  await goTo(page, setDir, 4, 3); await goTo(page, setDir, 9, 3);
  await goTo(page, setDir, 9, 2); await record();
  await goTo(page, setDir, 8, 1); await release();
  await goTo(page, setDir, 12, 2); await shot('2-echo'); await goTo(page, setDir, 13, 4);
  await until(page, 'second door', (s) => s.doors[1]);
  await goTo(page, setDir, 11, 5); await goTo(page, setDir, 10, 5); await goTo(page, setDir, 10, 7); await goTo(page, setDir, 12, 9);
  await until(page, 'drone to pass', (s) => s.drone < 11 * 1024 && s.droneNext < s.drone);
  await record(); await goTo(page, setDir, 12, 10); await release();
  await goTo(page, setDir, 11, 9); await shot('3-drone'); await goTo(page, setDir, 7, 9); await goTo(page, setDir, 2, 9);
  await until(page, 'win', (s) => s.won);
  assert.equal((await state(page)).deaths, 0);
  await shot('4-win');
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
  async 'browser simulation matches Node hashes'() {
    const page = await open({});
    const cases = JSON.parse(readFileSync('tests/fixtures/parity.json', 'utf8'));
    const got = await page.evaluate((cs) => cs.map((c) => __EZ.hashState(__EZ.simulate(__EZ.compileLevel(c.level), __EZ.decodeInputs(c.inputs)))), cases);
    assert.deepEqual(got, cases.map((c) => c.hashes.at(-1)));
  },
  async 'desktop: keyboard finishes the level, then Enter plays again'() {
    const page = await open({ viewport: { width: 960, height: 540 } }, { stepped: true });
    const held = new Set();
    const setDir = async (v, h) => {
      const want = new Set([v < 0 && 'KeyW', v > 0 && 'KeyS', h < 0 && 'KeyA', h > 0 && 'KeyD'].filter(Boolean));
      for (const k of held) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
      for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
    };
    await solve(page, setDir, () => page.keyboard.press('KeyE'), 'desktop');
    await page.keyboard.press('Enter');
    await run(page, 100);
    const s = await state(page);
    assert.deepEqual([s.won, s.echoes, s.x], [false, 0, 2 * 1024 + 512]);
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
    assert.ok(s.tick < moved.tick && s.x === 2 * 1024 + 512, 'restart returns to the start');
    await page.click('[data-r=lang]');
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    const [title, restart] = await page.evaluate(() => ['title', 'restart'].map((r) => document.querySelector(`[data-r=${r}]`).getBoundingClientRect().x));
    assert.ok(title > restart, 'layout mirrors in Arabic');
    await page.screenshot({ path: 'test-results/desktop-ar.png' });
    assert.deepEqual(page.errors, []);
  },
  async 'phone landscape: touch stick and echo button finish the level'() {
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
    await solve(page, setDir, () => page.tap('[data-r=echo]'), 'phone-ar');
    assert.deepEqual(page.errors, []);
  },
  async 'death: the drone kills, the HUD says so, and ZERO returns to the start'() {
    const page = await open({ viewport: { width: 960, height: 540 } }, { stepped: true });
    // Placed beside the drone lane; reaching it on foot is covered by the play-throughs.
    await page.evaluate(() => { const s = __EZ.scene.session.state; s.doors[1] = true; s.x = 9 * 1024 + 512; s.y = 10 * 1024 + 512; });
    await until(page, 'death', (s) => s.dead > 0);
    await run(page, 120);
    assert.match(await page.textContent('[data-r=hint]'), /Signal lost/);
    await page.screenshot({ path: 'test-results/death.png' });
    await until(page, 'respawn', (s) => !s.dead);
    const s = await state(page);
    assert.deepEqual([s.deaths, s.x, s.doors[1]], [1, 2 * 1024 + 512, true]);
    assert.deepEqual(page.errors, []);
  },
  async 'every hint fits beside the title and buttons, in both languages and orientations'() {
    for (const [device, lang] of [['Pixel 7', 'en'], ['Pixel 7 landscape', 'ar'], ['Pixel 7 landscape', 'en'], ['Pixel 7', 'ar']]) {
      const page = await open({ ...devices[device], deviceScaleFactor: 1 }, { query: `?lang=${lang}` });
      const bad = await page.evaluate(() => {
        const box = (r) => document.querySelector(`[data-r=${r}]`).getBoundingClientRect();
        const hint = document.querySelector('[data-r=hint]'), out = [];
        for (const text of Object.values(__EZ.HINTS[document.documentElement.lang])) {
          hint.textContent = text;
          const h = box('hint');
          for (const r of ['title', 'restart', 'lang', 'echo', 'cancel']) {
            const o = box(r);
            if (h.left < o.right && o.left < h.right && h.top < o.bottom && o.top < h.bottom) out.push(`${r}: ${text}`);
          }
          if (h.left < 0 || h.right > innerWidth || h.height > innerHeight / 4) out.push(`size: ${text}`);
        }
        return out;
      });
      assert.deepEqual(bad, [], `${device} ${lang}`);
      await page.close();
    }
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
