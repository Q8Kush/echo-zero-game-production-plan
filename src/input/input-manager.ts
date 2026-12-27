import { Input } from '../core/constants';

export type Bindings = Record<string, number>;
/** Keyed by physical key (KeyboardEvent.code), so Arabic and other keyboard layouts work unchanged. */
export const DEFAULT_BINDINGS: Bindings = {
  ArrowUp: Input.Up, KeyW: Input.Up, ArrowDown: Input.Down, KeyS: Input.Down,
  ArrowLeft: Input.Left, KeyA: Input.Left, ArrowRight: Input.Right, KeyD: Input.Right,
  KeyE: Input.Echo, Space: Input.Echo, KeyQ: Input.Cancel,
};
const SECTORS = [
  Input.Right, Input.Right | Input.Down, Input.Down, Input.Down | Input.Left,
  Input.Left, Input.Left | Input.Up, Input.Up, Input.Up | Input.Right,
];
/** Maps a stick vector (screen space, y down) to one of eight directions, with a dead zone. */
export function stickToMask(x: number, y: number, deadZone = 0.25): number {
  if (Math.hypot(x, y) < deadZone) return 0;
  return SECTORS[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8]!;
}

/** Merges every device into the bitmask the simulation consumes. */
export class InputManager {
  private readonly keys = new Set<string>();
  private touchMask = 0;
  /** Bits pressed since the last tick, so a tap shorter than one tick is never lost. */
  private latched = 0;
  constructor(readonly bindings: Bindings = { ...DEFAULT_BINDINGS }) {}

  attach(target: Window): void {
    target.addEventListener('keydown', (e) => {
      const bit = this.bindings[e.code];
      if (bit === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.latched |= bit;
      this.keys.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => this.clear());
  }
  tap(bit: number): void { this.latched |= bit; }
  setStick(x: number, y: number): void { this.touchMask = stickToMask(x, y); }
  clear(): void { this.keys.clear(); this.touchMask = 0; this.latched = 0; }
  /** Call once per tick. */
  sample(): number {
    let mask = this.latched | this.touchMask | this.gamepad();
    for (const code of this.keys) mask |= this.bindings[code] ?? 0;
    this.latched = 0;
    return mask;
  }
  private gamepad(): number {
    const pad = navigator.getGamepads?.().find((p) => p?.connected);
    if (!pad) return 0;
    let m = stickToMask(pad.axes[0] ?? 0, pad.axes[1] ?? 0, 0.35);
    const b = (i: number) => pad.buttons[i]?.pressed;
    if (b(12)) m |= Input.Up;
    if (b(13)) m |= Input.Down;
    if (b(14)) m |= Input.Left;
    if (b(15)) m |= Input.Right;
    if (b(0)) m |= Input.Echo;
    if (b(1)) m |= Input.Cancel;
    return m;
  }
}
