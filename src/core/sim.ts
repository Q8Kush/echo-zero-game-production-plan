import { BODY_HALF, HAZARD_HALF, Input, RESPAWN_TICKS, SPEED, SPEED_DIAG, TILE, TILE_SHIFT } from './constants';
import { hazardPosition, tileOf, type Level } from './level';

export interface EchoState {
  id: number;
  xs: number[];
  ys: number[];
  /** Index of the sample shown this tick. */
  cursor: number;
  holdLeft: number;
}
/** Plain data only: structuredClone(state) is a complete snapshot. */
export interface SimState {
  tick: number;
  won: boolean;
  deaths: number;
  /** Ticks left until ZERO returns; 0 while alive. */
  dead: number;
  hazardClock: number;
  x: number;
  y: number;
  /** 0 = screen up, then clockwise in 45 degree steps. */
  facing: number;
  moving: boolean;
  prevInput: number;
  recording: { xs: number[]; ys: number[] } | null;
  echoes: EchoState[];
  nextEchoId: number;
  plates: boolean[];
  doors: boolean[];
}
export type SimEvent =
  | { type: 'recordStart' | 'recordCancel' | 'won' | 'death' | 'respawn' }
  | { type: 'echoStart' | 'echoEnd' | 'echoFracture' | 'echoReplaced' | 'echoCancel'; id: number }
  | { type: 'plateDown' | 'plateUp' | 'doorOpen' | 'doorClose'; index: number };

const center = (tile: number) => (tile << TILE_SHIFT) + (TILE >> 1);

export function createState(level: Level): SimState {
  const { def } = level;
  return {
    tick: 0, won: false, deaths: 0, dead: 0, hazardClock: 0,
    x: center(def.start.x), y: center(def.start.y), facing: 4, moving: false,
    prevInput: 0, recording: null, echoes: [], nextEchoId: 1,
    plates: def.plates.map(() => false),
    doors: def.doors.map(() => false),
  };
}

// Screen direction -> world delta (isometric: screen up is world -x -y). Clockwise from up.
const DIRS: readonly (readonly [number, number])[] = [
  [-SPEED_DIAG, -SPEED_DIAG], [0, -SPEED], [SPEED_DIAG, -SPEED_DIAG], [SPEED, 0],
  [SPEED_DIAG, SPEED_DIAG], [0, SPEED], [-SPEED_DIAG, SPEED_DIAG], [-SPEED, 0],
];
/** Returns 0-7, or -1 when there is no net direction (opposite keys cancel). */
export function directionOf(input: number): number {
  const v = (input & Input.Down ? 1 : 0) - (input & Input.Up ? 1 : 0);
  const h = (input & Input.Right ? 1 : 0) - (input & Input.Left ? 1 : 0);
  if (v < 0) return h < 0 ? 7 : h > 0 ? 1 : 0;
  if (v > 0) return h < 0 ? 5 : h > 0 ? 3 : 4;
  return h < 0 ? 6 : h > 0 ? 2 : -1;
}

export function isSolid(level: Level, s: SimState, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= level.width || ty >= level.height) return true;
  const i = ty * level.width + tx;
  if (level.solid[i]) return true;
  const door = level.doorAt[i]!;
  return door >= 0 && !s.doors[door];
}

/** One axis at a time, clamped flush to the obstacle; this is what makes walls slide. */
function moveAxis(level: Level, s: SimState, horizontal: boolean, delta: number): boolean {
  if (delta === 0) return false;
  const pos = (horizontal ? s.x : s.y) + delta;
  const cross = horizontal ? s.y : s.x;
  const lead = tileOf(delta > 0 ? pos + BODY_HALF - 1 : pos - BODY_HALF);
  const from = tileOf(cross - BODY_HALF);
  const to = tileOf(cross + BODY_HALF - 1);
  let result = pos;
  let blocked = false;
  for (let c = from; c <= to; c++) {
    if (isSolid(level, s, horizontal ? lead : c, horizontal ? c : lead)) {
      result = delta > 0 ? (lead << TILE_SHIFT) - BODY_HALF : ((lead + 1) << TILE_SHIFT) + BODY_HALF;
      blocked = true;
      break;
    }
  }
  if (horizontal) s.x = result; else s.y = result;
  return blocked;
}

/** Corner assist: clipping the frame of an opening the body is mostly in front of slides it into the opening. */
function slideIntoOpening(level: Level, s: SimState, horizontal: boolean, delta: number): void {
  const along = tileOf(horizontal ? s.x : s.y) + Math.sign(delta);
  const cross = tileOf(horizontal ? s.y : s.x);
  if (isSolid(level, s, horizontal ? along : cross, horizontal ? cross : along)) return;
  const offset = (cross << TILE_SHIFT) + (TILE >> 1) - (horizontal ? s.y : s.x);
  moveAxis(level, s, !horizontal, Math.sign(offset) * Math.min(Math.abs(offset), SPEED_DIAG));
}

function bodyOverlapsTile(x: number, y: number, tx: number, ty: number): boolean {
  return x + BODY_HALF > tx * TILE && x - BODY_HALF < (tx + 1) * TILE
    && y + BODY_HALF > ty * TILE && y - BODY_HALF < (ty + 1) * TILE;
}

export const echoX = (e: EchoState) => e.xs[e.cursor]!;
export const echoY = (e: EchoState) => e.ys[e.cursor]!;

function commitRecording(level: Level, s: SimState, events: SimEvent[]): void {
  const rec = s.recording!;
  s.recording = null;
  if (s.echoes.length >= level.def.echo.max) {
    events.push({ type: 'echoReplaced', id: s.echoes.shift()!.id });
  }
  const id = s.nextEchoId++;
  // cursor -1: advanced to sample 0 later in this same tick.
  s.echoes.push({ id, xs: rec.xs, ys: rec.ys, cursor: -1, holdLeft: level.def.echo.holdTicks });
  events.push({ type: 'echoStart', id });
}

function updatePlatesAndDoors(level: Level, s: SimState, events: SimEvent[]): void {
  const alive = s.dead === 0;
  level.def.plates.forEach((p, index) => {
    const on = (x: number, y: number) => tileOf(x) === p.x && tileOf(y) === p.y;
    const down = (alive && on(s.x, s.y)) || s.echoes.some((e) => on(echoX(e), echoY(e)));
    if (down !== s.plates[index]) events.push({ type: down ? 'plateDown' : 'plateUp', index });
    s.plates[index] = down;
  });

  level.def.doors.forEach((d, index) => {
    const was = s.doors[index]!;
    let open = level.doorPlates[index]!.every((p) => s.plates[p]);
    if (was && !open) {
      // A door never closes on the living player; echoes do not hold doors.
      open = d.mode === 'latch' || (alive && bodyOverlapsTile(s.x, s.y, d.x, d.y));
    }
    if (open !== was) events.push({ type: open ? 'doorOpen' : 'doorClose', index });
    s.doors[index] = open;
  });
}

/** ZERO is gone for a moment, then returns to the start. Time and hazards keep running; latched doors stay open. */
function stepDead(level: Level, s: SimState): SimEvent[] {
  const events: SimEvent[] = [];
  updatePlatesAndDoors(level, s, events);
  s.moving = false;
  if (--s.dead === 0) {
    s.x = center(level.def.start.x);
    s.y = center(level.def.start.y);
    s.facing = 4;
    events.push({ type: 'respawn' });
  }
  s.hazardClock++;
  s.tick++;
  return events;
}

/**
 * Advances exactly one tick, mutating `s`. Order is part of the game rules:
 * commands, player, recording, echoes, plates, doors, fractures, hazards, exit.
 */
export function step(level: Level, s: SimState, input: number): SimEvent[] {
  const events: SimEvent[] = [];
  if (s.won) return events;
  const pressed = input & ~s.prevInput;
  s.prevInput = input;
  if (s.dead > 0) return stepDead(level, s);
  const rules = level.def.echo;

  if (pressed & Input.Cancel) {
    if (s.recording) {
      s.recording = null;
      events.push({ type: 'recordCancel' });
    } else {
      const e = s.echoes.pop();
      if (e) events.push({ type: 'echoCancel', id: e.id });
    }
  } else if (s.recording) {
    if (pressed & Input.Echo || s.recording.xs.length >= rules.recordTicks) commitRecording(level, s, events);
  } else if (pressed & Input.Echo && rules.max > 0) {
    s.recording = { xs: [], ys: [] };
    events.push({ type: 'recordStart' });
  }

  const dir = directionOf(input);
  s.moving = dir >= 0;
  if (dir >= 0) {
    s.facing = dir;
    const [dx, dy] = DIRS[dir]!;
    const blockedX = moveAxis(level, s, true, dx), blockedY = moveAxis(level, s, false, dy);
    if (blockedX && dy === 0) slideIntoOpening(level, s, true, dx);
    else if (blockedY && dx === 0) slideIntoOpening(level, s, false, dy);
  }
  if (s.recording) {
    s.recording.xs.push(s.x);
    s.recording.ys.push(s.y);
  }

  s.echoes = s.echoes.filter((e) => {
    if (e.cursor < e.xs.length - 1) { e.cursor++; return true; }
    if (e.holdLeft < 0 || e.holdLeft-- > 0) return true;
    events.push({ type: 'echoEnd', id: e.id });
    return false;
  });

  updatePlatesAndDoors(level, s, events);

  // An echo whose recorded path is blocked by a now-closed door fractures instead of clipping through.
  s.echoes = s.echoes.filter((e) => {
    const blocked = level.def.doors.some((d, i) => !s.doors[i] && bodyOverlapsTile(echoX(e), echoY(e), d.x, d.y));
    if (blocked) events.push({ type: 'echoFracture', id: e.id });
    return !blocked;
  });

  s.hazardClock++;
  const hit = level.hazards.some((h) => {
    const p = hazardPosition(h, s.hazardClock);
    return Math.abs(p.x - s.x) < BODY_HALF + HAZARD_HALF && Math.abs(p.y - s.y) < BODY_HALF + HAZARD_HALF;
  });
  if (hit) {
    s.deaths++;
    s.dead = RESPAWN_TICKS;
    s.recording = null;
    s.echoes = [];
    events.push({ type: 'death' });
  } else if (tileOf(s.x) === level.def.exit.x && tileOf(s.y) === level.def.exit.y) {
    s.won = true;
    events.push({ type: 'won' });
  }
  s.tick++;
  return events;
}

/** 32-bit FNV-1a over all gameplay state; used for determinism and cross-engine checks. */
export function hashState(s: SimState): number {
  let h = 0x811c9dc5;
  const add = (n: number) => {
    for (let i = 0; i < 4; i++) h = Math.imul(h ^ ((n >>> (i * 8)) & 255), 0x01000193) >>> 0;
  };
  add(s.tick); add(s.won ? 1 : 0); add(s.deaths); add(s.dead); add(s.hazardClock); add(s.x); add(s.y); add(s.facing); add(s.nextEchoId);
  add(s.recording ? s.recording.xs.length : 0);
  add(s.echoes.length);
  for (const e of s.echoes) { add(e.id); add(e.cursor); add(e.holdLeft); add(echoX(e)); add(echoY(e)); }
  for (const p of s.plates) add(p ? 1 : 0);
  for (const d of s.doors) add(d ? 1 : 0);
  return h;
}
