import { RULES_VERSION } from './constants';
import type { Level } from './level';
import { createState, hashState, step, type SimState } from './sim';

/** A full run stored as run-length encoded inputs: [mask, ticks, mask, ticks, ...]. */
export interface Replay {
  rulesVersion: number;
  levelId: string;
  levelVersion: number;
  inputs: number[];
}

export function encodeInputs(perTick: readonly number[]): number[] {
  const out: number[] = [];
  for (const mask of perTick) {
    if (out.length && out[out.length - 2] === mask) out[out.length - 1]!++;
    else out.push(mask, 1);
  }
  return out;
}
export function decodeInputs(rle: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < rle.length; i += 2) for (let n = rle[i + 1]!; n > 0; n--) out.push(rle[i]!);
  return out;
}

export function simulate(level: Level, perTick: readonly number[]): SimState {
  const s = createState(level);
  for (const input of perTick) step(level, s, input);
  return s;
}

const MAX_TICKS = 60 * 60 * 30;
const MAX_MASK = 511;

export type Verdict = { ok: true; ticks: number; deaths: number; hash: number } | { ok: false; reason: string };

/** Server-side check: the result is computed from inputs; nothing the client claims is trusted. */
export function verifyReplay(level: Level, replay: Replay): Verdict {
  const { inputs } = replay;
  if (replay.rulesVersion !== RULES_VERSION) return { ok: false, reason: 'rules version mismatch' };
  if (replay.levelId !== level.def.id || replay.levelVersion !== level.def.version) return { ok: false, reason: 'level mismatch' };
  if (!Array.isArray(inputs) || inputs.length % 2) return { ok: false, reason: 'malformed inputs' };
  let total = 0;
  for (let i = 0; i < inputs.length; i += 2) {
    const mask = inputs[i], count = inputs[i + 1];
    if (!Number.isInteger(mask) || mask! < 0 || mask! > MAX_MASK || !Number.isInteger(count) || count! < 1) {
      return { ok: false, reason: 'malformed inputs' };
    }
    total += count!;
    if (total > MAX_TICKS) return { ok: false, reason: 'too long' };
  }
  const s = simulate(level, decodeInputs(inputs));
  if (!s.won) return { ok: false, reason: 'exit not reached' };
  if (s.tick !== total) return { ok: false, reason: 'trailing inputs' };
  return { ok: true, ticks: s.tick, deaths: s.deaths, hash: hashState(s) };
}
