import { TILE, TILE_SHIFT } from './constants';

export interface Point { x: number; y: number }
export interface PlateDef extends Point { id: string }
export interface DoorDef extends Point {
  id: string;
  /** Every listed plate must be pressed at the same time. */
  requires: string[];
  /** latch: stays open once opened. hold: closes when any plate is released. */
  mode: 'latch' | 'hold';
}
/** Moves back and forth along an axis-aligned path. Kills ZERO on contact; echoes are immune. */
export interface HazardDef {
  id: string;
  path: Point[];
  /** Units per tick. */
  speed: number;
  /** Ticks added to the hazard clock. */
  offset: number;
}
/** Guidance shown while ZERO is inside the area. Presentation only: the simulation ignores it. */
export interface HintDef extends Point {
  w: number;
  h: number;
  key: string;
  /** Door that ends the hint once open. */
  until?: string;
}
export interface LevelDef {
  id: string;
  /** Bump on any gameplay-affecting change; replays are only valid for the version they were made on. */
  version: number;
  /** '#' wall, '.' floor, ' ' void. */
  grid: string[];
  start: Point;
  exit: Point;
  plates: PlateDef[];
  doors: DoorDef[];
  hazards?: HazardDef[];
  hints?: HintDef[];
  /** holdTicks: how long an echo stays at its last pose; -1 = until replaced or cancelled. */
  echo: { max: number; recordTicks: number; holdTicks: number };
}
export interface Hazard {
  /** Path corners in units. */
  xs: number[];
  ys: number[];
  length: number;
  speed: number;
  offset: number;
}
export interface Level {
  def: LevelDef;
  width: number;
  height: number;
  /** 1 = statically solid (wall, void). */
  solid: Uint8Array;
  /** Door index at a tile, or -1. */
  doorAt: Int16Array;
  /** Plate indexes required by each door. */
  doorPlates: number[][];
  hazards: Hazard[];
}

/** Validates and compiles level data. Throws listing every problem found. */
export function compileLevel(def: LevelDef): Level {
  const errors: string[] = [];
  const height = def.grid.length;
  const width = def.grid[0]?.length ?? 0;
  if (width === 0) throw new Error(`Level ${def.id}: empty grid`);
  const solid = new Uint8Array(width * height).fill(1);
  const doorAt = new Int16Array(width * height).fill(-1);
  def.grid.forEach((row, y) => {
    if (row.length !== width) errors.push(`row ${y} has width ${row.length}, expected ${width}`);
    for (let x = 0; x < width; x++) {
      const c = row[x];
      if (c === '.') solid[y * width + x] = 0;
      else if (c !== '#' && c !== ' ') errors.push(`unknown tile '${c}' at ${x},${y}`);
    }
  });
  const needFloor = (what: string, p: Point) => {
    const inside = Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < width && p.y < height;
    if (!inside || solid[p.y * width + p.x]) errors.push(`${what} at ${p.x},${p.y} is not on floor`);
  };
  needFloor('start', def.start);
  needFloor('exit', def.exit);
  const plateIndex = new Map<string, number>();
  def.plates.forEach((p, i) => {
    needFloor(`plate ${p.id}`, p);
    if (plateIndex.has(p.id)) errors.push(`duplicate plate ${p.id}`);
    plateIndex.set(p.id, i);
  });
  const doorPlates = def.doors.map((d, i) => {
    needFloor(`door ${d.id}`, d);
    if (d.requires.length === 0) errors.push(`door ${d.id} requires no plates`);
    if (d.mode !== 'latch' && d.mode !== 'hold') errors.push(`door ${d.id} has an invalid mode`);
    if (d.x === def.start.x && d.y === def.start.y) errors.push(`door ${d.id} is on the start`);
    doorAt[d.y * width + d.x] = i;
    return d.requires.map((id) => {
      const idx = plateIndex.get(id);
      if (idx === undefined) errors.push(`door ${d.id} requires unknown plate ${id}`);
      return idx ?? -1;
    });
  });
  const hazards = (def.hazards ?? []).map((h): Hazard => {
    let length = 0;
    if (h.path.length < 2) errors.push(`hazard ${h.id} needs at least two path points`);
    if (!Number.isInteger(h.speed) || h.speed < 1 || h.speed > 200 || !Number.isInteger(h.offset) || h.offset < 0) errors.push(`hazard ${h.id} has an invalid speed or offset`);
    h.path.forEach((p, i) => {
      const q = h.path[i + 1];
      if (!q) return;
      const dx = Math.sign(q.x - p.x), dy = Math.sign(q.y - p.y);
      if ((dx !== 0) === (dy !== 0)) { errors.push(`hazard ${h.id} path must turn at right angles`); return; }
      const tiles = Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
      length += tiles * TILE;
      for (let n = 0; n <= tiles; n++) {
        const t = { x: p.x + dx * n, y: p.y + dy * n };
        needFloor(`hazard ${h.id}`, t);
        if (t.x === def.start.x && t.y === def.start.y) errors.push(`hazard ${h.id} crosses the start`);
      }
    });
    const units = (n: number) => n * TILE + TILE / 2;
    return { xs: h.path.map((p) => units(p.x)), ys: h.path.map((p) => units(p.y)), length, speed: h.speed, offset: h.offset };
  });
  for (const h of def.hints ?? []) {
    if (h.until !== undefined && !def.doors.some((d) => d.id === h.until)) errors.push(`hint ${h.key} waits for unknown door ${h.until}`);
  }
  const e = def.echo;
  if (!(e.max >= 0) || !(e.recordTicks > 0) || !(e.holdTicks >= -1)) errors.push('invalid echo rules');
  if (errors.length) throw new Error(`Level ${def.id}: ${errors.join('; ')}`);
  return { def, width, height, solid, doorAt, doorPlates, hazards };
}

/** Position is a pure function of the hazard clock, so stopping the clock is all Freeze has to do. */
export function hazardPosition(h: Hazard, clock: number): Point {
  let d = ((clock + h.offset) * h.speed) % (2 * h.length);
  if (d > h.length) d = 2 * h.length - d;
  for (let i = 0; i < h.xs.length - 1; i++) {
    const x = h.xs[i]!, y = h.ys[i]!, dx = h.xs[i + 1]! - x, dy = h.ys[i + 1]! - y;
    const len = Math.abs(dx) + Math.abs(dy);
    if (d <= len) return { x: x + Math.sign(dx) * d, y: y + Math.sign(dy) * d };
    d -= len;
  }
  return { x: h.xs.at(-1)!, y: h.ys.at(-1)! };
}

export const tileOf = (units: number) => units >> TILE_SHIFT;
