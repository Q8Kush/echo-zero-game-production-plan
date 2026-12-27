import { compileLevel, type Level, type LevelDef } from '../core/level';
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
  tick(input: number): SimEvent[] {
    if (this.state.won) return [];
    this.prevX = this.state.x;
    this.prevY = this.state.y;
    this.log.push(input);
    return step(this.level, this.state, input);
  }
  replay(): Replay {
    return { levelId: this.level.def.id, levelVersion: this.level.def.version, inputs: encodeInputs(this.log) };
  }
}
