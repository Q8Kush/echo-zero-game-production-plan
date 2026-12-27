import { Input, SPEED, TILE } from '../../src/core/constants';
import { hazardPosition, type Level, type LevelDef } from '../../src/core/level';
import { createState, step, type SimEvent, type SimState } from '../../src/core/sim';

/** Drives the sim with legal inputs only, keeping the input log so a solution can be replayed. */
export class Bot {
  readonly s: SimState;
  readonly inputs: number[] = [];
  readonly events: SimEvent[] = [];
  constructor(readonly level: Level) { this.s = createState(level); }
  press(mask: number, ticks = 1): this {
    for (let i = 0; i < ticks; i++) {
      this.inputs.push(mask);
      this.events.push(...step(this.level, this.s, mask));
    }
    return this;
  }
  echo(): this { return this.press(Input.Echo).press(0); }
  waitUntil(test: (s: SimState) => boolean, maxTicks = 600): this {
    for (let i = 0; i < maxTicks; i++) { if (test(this.s)) return this; this.press(0); }
    throw new Error('bot waited too long');
  }
  goTo(tx: number, ty: number, maxTicks = 600): this {
    const gx = tx * TILE + TILE / 2, gy = ty * TILE + TILE / 2;
    for (let i = 0; i < maxTicks && !this.s.won; i++) {
      const sx = Math.abs(gx - this.s.x) < SPEED ? 0 : Math.sign(gx - this.s.x);
      const sy = Math.abs(gy - this.s.y) < SPEED ? 0 : Math.sign(gy - this.s.y);
      if (!sx && !sy) return this;
      this.press(worldToInput(sx, sy));
    }
    if (this.s.won) return this;
    throw new Error(`bot stuck at ${this.s.x},${this.s.y} heading to ${tx},${ty}`);
  }
}
export function worldToInput(x: number, y: number): number {
  const v = x + y, h = x - y;
  return (v < 0 ? Input.Up : v > 0 ? Input.Down : 0) | (h < 0 ? Input.Left : h > 0 ? Input.Right : 0);
}
export const solvePoc01 = (level: Level) =>
  new Bot(level).goTo(3, 1).echo().goTo(1, 1).echo().goTo(1, 8).goTo(5, 5).goTo(5, 4).goTo(11, 4);
export const solvePoc02 = (level: Level) =>
  new Bot(level).goTo(1, 2).echo().goTo(1, 1).press(0, 200).echo()
    .goTo(1, 4).echo().goTo(1, 5).press(0, 60).echo().goTo(5, 3).press(0, 40).goTo(10, 3);

/** Drone x position and whether it is heading left. */
export function drone(level: Level, s: SimState): { x: number; left: boolean } {
  const h = level.hazards[0]!, x = hazardPosition(h, s.hazardClock).x;
  return { x, left: hazardPosition(h, s.hazardClock + 1).x < x };
}
export const solveW104 = (level: Level) => {
  const b = new Bot(level).goTo(4, 1).goTo(4, 3).goTo(9, 3)
    .goTo(9, 2).echo().goTo(8, 1).echo().goTo(12, 2).goTo(13, 4).waitUntil((s) => s.doors[1]!)
    .goTo(11, 5).goTo(10, 5).goTo(10, 7).goTo(12, 9);
  return b.waitUntil((s) => { const d = drone(level, s); return d.left && d.x < 11 * TILE; })
    .echo().goTo(12, 10).echo().goTo(11, 9).goTo(7, 9).goTo(2, 9);
};

/** Deterministic pseudo-random input held for short bursts. */
export function fuzzInputs(seed: number, ticks: number): number[] {
  const out: number[] = [];
  let r = seed >>> 0;
  const next = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r; };
  while (out.length < ticks) {
    const mask = (next() & 15) | (next() % 6 === 0 ? Input.Echo : 0) | (next() % 40 === 0 ? Input.Cancel : 0);
    for (let n = 1 + (next() % 30); n > 0 && out.length < ticks; n--) out.push(mask);
  }
  return out;
}

/** Fuzzing arena: pillars, tight gaps and both door types, so corners and doors are hit constantly. */
export const ARENA: LevelDef = {
  id: 'arena', version: 1,
  grid: ['#############', '#...#...#..##', '#.#...#.....#', '#...#...#.#.#', '##.##.#.#...#', '#.....#...#.#', '#.#.#...#...#', '#...#.#.....#', '#############'],
  start: { x: 5, y: 5 }, exit: { x: 1, y: 1 },
  plates: [{ id: 'A', x: 3, y: 2 }, { id: 'B', x: 7, y: 5 }, { id: 'C', x: 3, y: 5 }],
  doors: [
    { id: 'D1', x: 5, y: 2, requires: ['A'], mode: 'hold' }, { id: 'D2', x: 7, y: 3, requires: ['B'], mode: 'hold' },
    { id: 'D3', x: 2, y: 4, requires: ['A', 'C'], mode: 'latch' }, { id: 'D4', x: 5, y: 6, requires: ['C'], mode: 'hold' },
  ],
  hazards: [{ id: 'K1', path: [{ x: 9, y: 1 }, { x: 9, y: 5 }, { x: 8, y: 5 }], speed: 40, offset: 30 }],
  echo: { max: 2, recordTicks: 360, holdTicks: 180 },
};
