/** Measures the Phaser and Godot web builds under identical conditions. Software GL: compare ratios, not absolute FPS. */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const engines = {
  phaser: { dir: 'dist', ready: () => window.__EZ?.booted() && performance.now(), clear: () => { __EZ.scene.frames.length = 0; }, frames: () => __EZ.scene.frames },
  godot: { dir: 'poc/godot/build', ready: () => window.__GD && performance.now(), clear: () => { window.__GDF.length = 0; }, frames: () => window.__GDF },
};
const rss = () => execSync('ps -eo rss,args').toString().split('\n').filter((l) => l.includes('--type=renderer')).reduce((n, l) => n + parseInt(l), 0) / 1024;
const pct = (a, p) => a.sort((x, y) => x - y)[Math.floor(a.length * p)];
const result = {};
mkdirSync('poc/results', { recursive: true });
for (const [name, e] of Object.entries(engines)) {
  const site = await serve(e.dir);
  const r = (result[name] = { load: {}, bench: {} });
  for (const [label, cpu, mbps] of [['fast', 1, 0], ['10Mbps_cpu4x', 4, 10]]) {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    const errors = [];
    page.on('pageerror', (x) => errors.push(String(x)));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    let bytes = 0;
    cdp.on('Network.loadingFinished', (x) => { bytes += x.encodedDataLength; });
    if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    if (mbps) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (mbps * 1e6) / 8, uploadThroughput: 1e6 });
    await page.goto(site.url, { waitUntil: 'commit' });
    const t = await (await page.waitForFunction(e.ready, null, { timeout: 90000, polling: 30 })).jsonValue();
    r.load[label] = { readyMs: Math.round(t), kb: Math.round(bytes / 1024), errors };
    if (label === 'fast') {
      await page.waitForTimeout(1500);
      r.rendererRssMb = Math.round(rss());
      await page.screenshot({ path: `poc/results/${name}.png` });
    }
    await browser.close();
  }
  for (const n of [1, 1000, 4000]) {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    await page.goto(`${site.url}?bench=${n}`);
    await page.waitForFunction(e.ready, null, { timeout: 60000 });
    await page.waitForTimeout(1000);
    await page.evaluate(e.clear);
    await page.waitForTimeout(3000);
    const f = await page.evaluate(e.frames);
    const d = f.slice(1).map((x, i) => x - f[i]);
    r.bench[n] = { fps: +((1000 * d.length) / (f.at(-1) - f[0])).toFixed(1), p95ms: +pct(d, 0.95).toFixed(1) };
    await browser.close();
  }
  site.close();
}
writeFileSync('poc/results/engine-comparison.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 1));
