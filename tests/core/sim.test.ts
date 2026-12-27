import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODY_HALF, Input, SPEED, SPEED_DIAG, TILE } from '../../src/core/constants';
import { compileLevel, type LevelDef } from '../../src/core/level';
import { decodeInputs, encodeInputs, simulate, verifyReplay } from '../../src/core/replay';
import { createState, echoX, echoY, hashState, isSolid, step, type SimState } from '../../src/core/sim';
import { LEVELS } from '../../src/levels';
import { ARENA, Bot, fuzzInputs, solvePoc01, solvePoc02 } from './bot';

const L1 = compileLevel(LEVELS[0]!);
const L2 = compileLevel(LEVELS[1]!);
const variant = (over: Partial<LevelDef>, base = LEVELS[0]!) => compileLevel({ ...base, ...over });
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
    const level = variant({ doors: [{ ...LEVELS[1]!.doors[0]!, mode: 'latch' }] }, LEVELS[1]!);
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
    const level = variant({ doors: [{ ...LEVELS[1]!.doors[0]!, requires: ['A'] }] }, LEVELS[1]!);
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
    const level = variant({ doors: [{ ...LEVELS[1]!.doors[0]!, requires: ['A'] }] }, LEVELS[1]!);
    const b = new Bot(level).goTo(1, 2).echo().goTo(1, 1).echo().goTo(5, 3).goTo(7, 3).press(0, 600);
    expect(b.s.doors[0]).toBe(true);
    b.goTo(9, 3).press(0);
    expect(b.s.doors[0]).toBe(false);
  });
});

describe('levels', () => {
  it.each([['poc-01', L1, solvePoc01], ['poc-02', L2, solvePoc02]] as const)('%s has a verified solution', (_id, level, solve) => {
    const b = solve(level);
    expect(b.s.won).toBe(true);
    expect(simulate(level, b.inputs).won).toBe(true);
  });
  it('poc-02 fails when only one echo is allowed on the same route', () => {
    const one = variant({ echo: { ...LEVELS[1]!.echo, max: 1 } }, LEVELS[1]!);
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
        if (insideSolid(level, a)) throw new Error(`seed ${seed} tick ${a.tick}: inside solid`);
        if (a.echoes.length > 2) throw new Error('too many echoes');
      }
    }
    // Guards the test itself: the fuzz must actually reach these situations.
    for (const type of ['echoStart', 'echoEnd', 'echoFracture', 'echoReplaced', 'echoCancel', 'recordCancel', 'plateUp', 'doorOpen', 'doorClose']) {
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
  const replay = { levelId: 'poc-01', levelVersion: 1, inputs: encodeInputs(b.inputs) };
  it('round-trips and accepts a genuine run', () => {
    expect(decodeInputs(replay.inputs)).toEqual(b.inputs);
    expect(verifyReplay(L1, replay)).toMatchObject({ ok: true, ticks: b.s.tick });
  });
  it.each([
    ['truncated run', { inputs: replay.inputs.slice(0, -2) }],
    ['wrong level version', { levelVersion: 2 }],
    ['negative count', { inputs: [0, -5, ...replay.inputs] }],
    ['huge count', { inputs: [0, 1e12] }],
    ['odd length', { inputs: [0] }],
    ['padding after the win', { inputs: [...replay.inputs, 0, 5] }],
  ])('rejects a %s', (_n, over) => {
    expect(verifyReplay(L1, { ...replay, ...over }).ok).toBe(false);
  });
});
