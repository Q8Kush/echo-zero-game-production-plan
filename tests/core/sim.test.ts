import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODY_HALF, HAZARD_HALF, Input, RESPAWN_TICKS, RULES_VERSION, SPEED, SPEED_DIAG, TILE } from '../../src/core/constants';
import { compileLevel, hazardPosition, type LevelDef } from '../../src/core/level';
import { decodeInputs, encodeInputs, simulate, verifyReplay } from '../../src/core/replay';
import { createState, echoX, echoY, hashState, isSolid, step, type SimState } from '../../src/core/sim';
import { LEVELS } from '../../src/levels';
import { TEST_LEVELS } from '../levels';
import { ARENA, Bot, drone, fuzzInputs, solvePoc01, solvePoc02, solveW104 } from './bot';

const L1 = compileLevel(TEST_LEVELS[0]!);
const L2 = compileLevel(TEST_LEVELS[1]!);
const variant = (over: Partial<LevelDef>, base = TEST_LEVELS[0]!) => compileLevel({ ...base, ...over });
const insideSolid = (level: typeof L1, s: SimState) => {
  for (const dx of [-BODY_HALF, BODY_HALF - 1]) for (const dy of [-BODY_HALF, BODY_HALF - 1]) {
    if (isSolid(level, s, (s.x + dx) >> 10, (s.y + dy) >> 10)) return true;
  }
  return false;
};

describe('movement', () => {
  it.each([
    ['up', Input.Up, -SPEED_DIAG, -SPEED_DIAG], ['up-right', Input.Up | Input.Right, 0, -SPEED],
    ['right', Input.Right, SPEED_DIAG, -SPEED_DIAG], ['down-right', Input.Down | Input.Right, SPEED, 0],
    ['down', Input.Down, SPEED_DIAG, SPEED_DIAG], ['down-left', Input.Down | Input.Left, 0, SPEED],
    ['left', Input.Left, -SPEED_DIAG, SPEED_DIAG], ['up-left', Input.Up | Input.Left, -SPEED, 0],
  ])('moves %s along the isometric axes', (_n, mask, dx, dy) => {
    const s = createState(L1); const { x, y } = s;
    step(L1, s, mask);
    expect([s.x - x, s.y - y]).toEqual([dx, dy]);
  });
  it('cancels opposite directions', () => {
    const s = createState(L1); const { x, y } = s;
    step(L1, s, Input.Up | Input.Down);
    expect([s.x, s.y]).toEqual([x, y]);
  });
  it('stops flush against walls and slides along them', () => {
    const b = new Bot(L1).press(Input.Up | Input.Left, 300);
    expect(b.s.x).toBe(TILE + BODY_HALF);
    const y = b.s.y;
    b.press(Input.Up, 10);
    expect(b.s.x).toBe(TILE + BODY_HALF);
    expect(b.s.y).toBe(y - 10 * SPEED_DIAG);
  });
  it.each([-1, 1])('slides into an opening when up to 0.45 tile off centre (side %i)', (side) => {
    const s = createState(L2);
    s.doors[0] = true;
    s.x = 6 * TILE + 512; s.y = 3 * TILE + 512 + side * 460;
    // Latch open for this check: the door rule would otherwise close it.
    const level = variant({ doors: [{ ...TEST_LEVELS[1]!.doors[0]!, mode: 'latch' }] }, TEST_LEVELS[1]!);
    for (let i = 0; i < 60; i++) step(level, s, Input.Down | Input.Right);
    expect(s.x).toBeGreaterThan(8 * TILE);
  });
  it('is blocked by a closed door', () => {
    const b = new Bot(L1).press(Input.Down | Input.Right, 300);
    expect(b.s.x).toBe(8 * TILE - BODY_HALF);
  });
});

describe('echo', () => {
  it('replays every recorded position with identical timing', () => {
    const b = new Bot(L1).press(Input.Echo);
    const track = [[b.s.x, b.s.y]];
    for (const m of fuzzInputs(7, 200).map((i) => i & 15)) { b.press(m); track.push([b.s.x, b.s.y]); }
    b.press(Input.Echo);
    for (const [x, y] of track) {
      const e = b.s.echoes[0]!;
      expect([echoX(e), echoY(e)]).toEqual([x, y]);
      b.press(Input.Down);
    }
  });
  it('auto-commits at the recording limit of 360 ticks (6 s)', () => {
    const b = new Bot(L1).echo().press(0, 358);
    expect(b.s.recording!.xs.length).toBe(360);
    b.press(0);
    expect(b.s.recording).toBeNull();
    expect(b.s.echoes[0]!.xs.length).toBe(360);
  });
  it('holds its last pose for exactly holdTicks, then ends', () => {
    const b = new Bot(L1).press(Input.Echo).press(0, 9).press(Input.Echo).press(0, 9 + 180);
    expect(b.s.echoes).toHaveLength(1);
    b.press(0);
    expect(b.s.echoes).toHaveLength(0);
    expect(b.events.at(-1)!.type).toBe('echoEnd');
  });
  it('presses plates, and releases them when it ends', () => {
    const b = new Bot(L1).goTo(2, 1).echo().goTo(1, 1).echo().goTo(5, 4);
    expect(b.s.plates).toEqual([true, false]);
    b.press(0, 400);
    expect(b.s.plates).toEqual([false, false]);
  });
  it('supports two echoes and replaces the oldest beyond the limit', () => {
    const b = new Bot(L1);
    for (let i = 0; i < 3; i++) b.echo().echo();
    expect(b.s.echoes.map((e) => e.id)).toEqual([2, 3]);
    expect(b.events.some((e) => e.type === 'echoReplaced' && e.id === 1)).toBe(true);
  });
  it('cancels the recording first, then the newest echo', () => {
    const b = new Bot(L1).echo().echo().echo().echo().echo();
    expect(b.s.recording).not.toBeNull();
    b.press(Input.Cancel).press(0);
    expect(b.s.recording).toBeNull();
    expect(b.s.echoes.map((e) => e.id)).toEqual([1, 2]);
    b.press(Input.Cancel);
    expect(b.s.echoes.map((e) => e.id)).toEqual([1]);
  });
  it('cannot be created on levels that disable it', () => {
    const b = new Bot(variant({ echo: { max: 0, recordTicks: 360, holdTicks: 180 } })).echo();
    expect(b.s.recording).toBeNull();
  });
  it('fractures when a closed door blocks its recorded path', () => {
    // An echo opens the way; the player records a walk through; then the door has closed for the replay.
    const level = variant({ doors: [{ ...TEST_LEVELS[1]!.doors[0]!, requires: ['A'] }] }, TEST_LEVELS[1]!);
    const b = new Bot(level).goTo(1, 2).echo().goTo(1, 1).press(0, 120).echo().goTo(5, 3).echo().goTo(8, 3);
    expect(b.s.doors[0]).toBe(true);
    b.press(0, 300);
    expect(b.s.doors[0]).toBe(false);
    expect(b.s.recording).not.toBeNull();
    b.press(Input.Echo).press(0, 200);
    expect(b.events.some((e) => e.type === 'echoFracture')).toBe(true);
    expect(b.s.doors[0]).toBe(false);
  });
});

describe('doors', () => {
  it('needs both plates at once: one body visiting both in turn is not enough', () => {
    const b = new Bot(L1).goTo(1, 1).goTo(1, 8);
    expect(b.s.doors[0]).toBe(false);
  });
  it('never closes on the player', () => {
    const level = variant({ doors: [{ ...TEST_LEVELS[1]!.doors[0]!, requires: ['A'] }] }, TEST_LEVELS[1]!);
    const b = new Bot(level).goTo(1, 2).echo().goTo(1, 1).echo().goTo(5, 3).goTo(7, 3).press(0, 600);
    expect(b.s.doors[0]).toBe(true);
    b.goTo(9, 3).press(0);
    expect(b.s.doors[0]).toBe(false);
  });
});

describe('hazards and death', () => {
  const W = compileLevel(LEVELS[0]!);
  /** An open room with a drone sweeping the row below ZERO. */
  const room = (over: Partial<LevelDef> = {}) => compileLevel({
    id: 'room', version: 1, grid: ['#########', '#.......#', '#.......#', '#.......#', '#########'],
    start: { x: 2, y: 1 }, exit: { x: 7, y: 1 }, plates: [{ id: 'A', x: 4, y: 3 }, { id: 'B', x: 2, y: 1 }], doors: [],
    hazards: [{ id: 'K', path: [{ x: 7, y: 3 }, { x: 1, y: 3 }], speed: 51, offset: 0 }],
    echo: { max: 2, recordTicks: 360, holdTicks: 180 }, ...over,
  });
  it('patrols its path and returns, for any clock value', () => {
    const h = compileLevel(ARENA).hazards[0]!;
    let prev = hazardPosition(h, 0);
    const xs = new Set<number>();
    for (let t = 1; t < 5000; t++) {
      const p = hazardPosition(h, t);
      expect(Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y)).toBeLessThanOrEqual(h.speed);
      xs.add(p.x >> 10); prev = p;
    }
    expect([...xs].sort()).toEqual([8, 9]);
  });
  it('kills on contact, then returns ZERO to the start with time still counted', () => {
    const b = new Bot(room()).goTo(2, 3).waitUntil((s) => s.deaths === 1);
    expect(b.s.dead).toBe(RESPAWN_TICKS);
    const at = b.s.tick;
    b.press(Input.Right, RESPAWN_TICKS - 1);
    expect(b.s.dead).toBe(1);
    b.press(0);
    expect(b.s).toMatchObject({ dead: 0, x: 2 * TILE + 512, y: TILE + 512, tick: at + RESPAWN_TICKS });
    expect(b.events.at(-1)!.type === 'respawn' || b.events.some((e) => e.type === 'respawn')).toBe(true);
  });
  it('does not kill from the next lane', () => {
    const b = new Bot(room()).goTo(3, 2).press(0, 1000);
    expect(b.s.deaths).toBe(0);
  });
  it('passes through echoes without harm', () => {
    const level = room();
    const b = new Bot(level).goTo(4, 2).waitUntil((s) => { const d = drone(level, s); return d.left && d.x < 3 * TILE; })
      .echo().goTo(4, 3).echo().goTo(5, 2);
    let touched = false;
    for (let i = 0; i < 170; i++) {
      b.press(0);
      const e = b.s.echoes[0], d = drone(level, b.s);
      if (e && Math.abs(d.x - echoX(e)) < BODY_HALF + HAZARD_HALF && echoY(e) > 3 * TILE) { touched = true; expect(b.s.plates[0]).toBe(true); }
    }
    expect(touched).toBe(true);
    expect(b.s.deaths).toBe(0);
  });
  it('clears echoes and the recording on death, and no ability works while dead', () => {
    const b = new Bot(room()).echo().echo().echo().goTo(2, 3).waitUntil((s) => s.deaths === 1);
    expect([b.s.echoes.length, b.s.recording]).toEqual([0, null]);
    b.echo();
    expect(b.s.recording).toBeNull();
    expect(b.s.plates).toEqual([false, false]);
  });
  it('keeps latched doors open and closes hold doors on death', () => {
    const doors = (mode: 'latch' | 'hold') => [{ id: 'D', x: 6, y: 1, requires: ['A'], mode }];
    for (const mode of ['latch', 'hold'] as const) {
      const b = new Bot(room({ doors: doors(mode) })).goTo(4, 2).goTo(4, 3).waitUntil((s) => s.deaths === 1).press(0, 60);
      expect(b.s.doors[0], mode).toBe(mode === 'latch');
    }
  });
  it('rejects hazards that cross walls, the start, or run diagonally', () => {
    const bad = (path: { x: number; y: number }[]) => () => room({ hazards: [{ id: 'K', path, speed: 51, offset: 0 }] });
    expect(bad([{ x: 1, y: 1 }, { x: 5, y: 1 }])).toThrow(/crosses the start/);
    expect(bad([{ x: 1, y: 3 }, { x: 1, y: 4 }])).toThrow(/not on floor/);
    expect(bad([{ x: 4, y: 1 }, { x: 5, y: 2 }])).toThrow(/right angles/);
  });

  describe('First Echo (w1-04)', () => {
    it('has a verified deathless solution that uses two echoes', () => {
      const b = solveW104(W);
      expect(b.s).toMatchObject({ won: true, deaths: 0, nextEchoId: 3 });
      console.log(`w1-04 scripted solution: ${(b.s.tick / 60).toFixed(1)} s`);
    });
    it('cannot be finished without echoes', () => {
      const noEcho = compileLevel({ ...LEVELS[0]!, echo: { ...LEVELS[0]!.echo, max: 0 } });
      expect(simulate(noEcho, solveW104(W).inputs).won).toBe(false);
      // The second door needs two bodies at once, so one body is confined to the first two rooms.
      for (let seed = 1; seed <= 10; seed++) {
        const s = createState(noEcho);
        for (const i of fuzzInputs(seed, 20_000)) { step(noEcho, s, i); if (s.doors[1] || s.y > 7 * TILE) throw new Error('escaped'); }
      }
    });
    it('needs the third-room echo too: ZERO alone cannot outrun the closing door', () => {
      const b = solveW104(W);
      const s = createState(W);
      // Start in room three with door two open, step off the plate and run at full speed.
      s.doors[1] = true; s.x = 12 * TILE + 512; s.y = 9 * TILE + 512;
      const run = new Bot(W); Object.assign(run.s, s);
      run.waitUntil((q) => { const d = drone(W, q); return d.left && d.x < 11 * TILE; }).goTo(12, 10);
      expect(run.s.doors[2]).toBe(true);
      expect(() => run.goTo(11, 9).goTo(5, 9)).toThrow(/stuck/);
      expect(b.s.won).toBe(true);
    });
    it('makes waiting on the last plate fatal, so the echo must take the risk', () => {
      const run = new Bot(W);
      run.s.doors[1] = true; run.s.x = 12 * TILE + 512; run.s.y = 9 * TILE + 512;
      run.waitUntil((q) => { const d = drone(W, q); return d.left && d.x < 11 * TILE; }).goTo(12, 10).press(0, 240);
      expect(run.s.deaths).toBe(1);
    });
  });
});

describe('levels', () => {
  it.each([['poc-01', L1, solvePoc01], ['poc-02', L2, solvePoc02]] as const)('%s has a verified solution', (_id, level, solve) => {
    const b = solve(level);
    expect(b.s.won).toBe(true);
    expect(simulate(level, b.inputs).won).toBe(true);
  });
  it('poc-02 fails when only one echo is allowed on the same route', () => {
    const one = variant({ echo: { ...TEST_LEVELS[1]!.echo, max: 1 } }, TEST_LEVELS[1]!);
    expect(simulate(one, solvePoc02(L2).inputs).won).toBe(false);
  });
  it('rejects invalid data with every problem listed', () => {
    expect(() => variant({ exit: { x: 0, y: 0 }, doors: [{ id: 'D', x: 8, y: 4, requires: ['Z'], mode: 'latch' }] }))
      .toThrow(/exit at 0,0.*unknown plate Z/);
  });
});

describe('determinism', () => {
  it('gives identical hashes on repeat runs, and never enters a solid (200k fuzzed ticks)', () => {
    const arena = compileLevel(ARENA);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const level = [arena, arena, L1, L2][seed % 4]!;
      const inputs = fuzzInputs(seed, 10_000);
      const a = createState(level), b = createState(level);
      for (const i of inputs) {
        for (const e of step(level, a, i)) seen.add(e.type);
        step(level, b, i);
        if (hashState(a) !== hashState(b)) throw new Error('diverged');
        if (!a.dead && insideSolid(level, a)) throw new Error(`seed ${seed} tick ${a.tick}: inside solid`);
        if (a.echoes.length > 2) throw new Error('too many echoes');
      }
    }
    // Guards the test itself: the fuzz must actually reach these situations.
    for (const type of ['echoStart', 'echoEnd', 'echoFracture', 'echoReplaced', 'echoCancel', 'recordCancel', 'plateUp', 'doorOpen', 'doorClose', 'death', 'respawn']) {
      expect(seen, `fuzz never produced ${type}`).toContain(type);
    }
  });
  it('continues identically from a snapshot (basis for Rewind and reconnection)', () => {
    const inputs = fuzzInputs(42, 2000);
    const a = createState(L1);
    inputs.slice(0, 1000).forEach((i) => step(L1, a, i));
    const b = structuredClone(a);
    inputs.slice(1000).forEach((i) => { step(L1, a, i); });
    inputs.slice(1000).forEach((i) => { step(L1, b, i); });
    expect(hashState(b)).toBe(hashState(a));
    expect(b).toEqual(a);
  });
  it('core uses no clocks, randomness, floats helpers or engine imports', () => {
    for (const f of readdirSync('src/core')) {
      const src = readFileSync(`src/core/${f}`, 'utf8');
      expect(src, f).not.toMatch(/Math\.(random|sin|cos|sqrt|hypot|atan2)|Date\b|performance\.|setTimeout|from 'phaser'/);
    }
  });
});

describe('replay verification', () => {
  const b = solvePoc01(L1);
  const replay = { rulesVersion: RULES_VERSION, levelId: 'poc-01', levelVersion: 1, inputs: encodeInputs(b.inputs) };
  it('round-trips and accepts a genuine run', () => {
    expect(decodeInputs(replay.inputs)).toEqual(b.inputs);
    expect(verifyReplay(L1, replay)).toMatchObject({ ok: true, ticks: b.s.tick });
  });
  it.each([
    ['truncated run', { inputs: replay.inputs.slice(0, -2) }],
    ['run made under other rules', { rulesVersion: RULES_VERSION - 1 }],
    ['wrong level version', { levelVersion: 2 }],
    ['negative count', { inputs: [0, -5, ...replay.inputs] }],
    ['huge count', { inputs: [0, 1e12] }],
    ['odd length', { inputs: [0] }],
    ['padding after the win', { inputs: [...replay.inputs, 0, 5] }],
  ])('rejects a %s', (_n, over) => {
    expect(verifyReplay(L1, { ...replay, ...over }).ok).toBe(false);
  });
});
