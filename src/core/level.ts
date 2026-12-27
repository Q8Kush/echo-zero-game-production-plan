import { TILE_SHIFT } from './constants';

export interface Point { x: number; y: number }
export interface PlateDef extends Point { id: string }
export interface DoorDef extends Point {
  id: string;
  /** Every listed plate must be pressed at the same time. */
  requires: string[];
  /** latch: stays open once opened. hold: closes when any plate is released. */
  mode: 'latch' | 'hold';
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
  /** holdTicks: how long an echo stays at its last pose; -1 = until replaced or cancelled. */
  echo: { max: number; recordTicks: number; holdTicks: number };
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
  const e = def.echo;
  if (!(e.max >= 0) || !(e.recordTicks > 0) || !(e.holdTicks >= -1)) errors.push('invalid echo rules');
  if (errors.length) throw new Error(`Level ${def.id}: ${errors.join('; ')}`);
  return { def, width, height, solid, doorAt, doorPlates };
}

export const tileOf = (units: number) => units >> TILE_SHIFT;
