import { RULES_VERSION } from '../core/constants';
import { compileLevel, tileOf, type Level, type LevelDef } from '../core/level';
import { encodeInputs, type Replay } from '../core/replay';
import { createState, step, type SimEvent, type SimState } from '../core/sim';

/** One attempt at one level: owns the sim state and the input log that proves the result. */
export class Session {
  readonly level: Level;
  state: SimState;
  prevX: number;
  prevY: number;
  private log: number[] = [];

  constructor(def: LevelDef) {
    this.level = compileLevel(def);
    this.state = createState(this.level);
    this.prevX = this.state.x;
    this.prevY = this.state.y;
  }
  restart(): void {
    this.state = createState(this.level);
    this.prevX = this.state.x;
    this.prevY = this.state.y;
    this.log = [];
  }
  /** Key of the guidance to show now, or null. */
  hint(): string | null {
    const s = this.state, tx = tileOf(s.x), ty = tileOf(s.y), { def } = this.level;
    if (s.won || s.dead) return null;
    if (s.recording) return 'recording';
    const h = def.hints?.find((z) => tx >= z.x && ty >= z.y && tx < z.x + z.w && ty < z.y + z.h);
    if (!h || (h.until && s.doors[def.doors.findIndex((d) => d.id === h.until)])) return null;
    return s.echoes.length ? `${h.key}Echo` : h.key;
  }
  tick(input: number): SimEvent[] {
    if (this.state.won) return [];
    this.prevX = this.state.x;
    this.prevY = this.state.y;
    this.log.push(input);
    const events = step(this.level, this.state, input);
    // Do not interpolate the jump back to the start.
    if (events.some((e) => e.type === 'respawn')) { this.prevX = this.state.x; this.prevY = this.state.y; }
    return events;
  }
  replay(): Replay {
    return { rulesVersion: RULES_VERSION, levelId: this.level.def.id, levelVersion: this.level.def.version, inputs: encodeInputs(this.log) };
  }
}
