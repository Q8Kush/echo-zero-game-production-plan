import Phaser from 'phaser';
import type { Session } from '../app/session';
import { TILE } from '../core/constants';
import { directionOf, echoX, echoY, type EchoState, type SimEvent } from '../core/sim';
import { isoDepth, isoX, isoY, TH } from './iso';
import { TEX_SCALE } from './textures';

const CYAN = 0x35e3ff, ORANGE = 0xff9a3d;
const mid = (tile: number) => tile * TILE + TILE / 2;
interface EchoView { body: Phaser.GameObjects.Image; ring: Phaser.GameObjects.Image; facing: number }

/** Marks walls that stand between the camera and any floor, so plates, exits and ZERO are never hidden. */
function cutaway(grid: string[]): boolean[][] {
  const low = grid.map((row) => [...row].map(() => false));
  grid.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '#') return;
    low[y]![x] = [[-1, 0], [0, -1], [-1, -1]].some(([dx, dy]) => {
      const nx = x + dx!, ny = y + dy!;
      return grid[ny]?.[nx] === '.' || low[ny]?.[nx] === true;
    });
  }));
  return low;
}

/** Draws a session. Reads simulation state, never writes it. */
export class LevelView {
  readonly player: Phaser.GameObjects.Image;
  /** Camera target: between ZERO and the level centre, so the space ahead stays in view. */
  readonly focus = new Phaser.Math.Vector2();
  private readonly centre: Phaser.Math.Vector2;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly recRing: Phaser.GameObjects.Image;
  private readonly plates: Phaser.GameObjects.Image[];
  private readonly doors: { shut: Phaser.GameObjects.Image; open: Phaser.GameObjects.Image }[];
  private readonly echoes = new Map<number, EchoView>();
  private readonly all: Phaser.GameObjects.GameObject[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly session: Session) {
    const { level } = session, { def } = level;
    const cx = (level.width * TILE) / 2, cy = (level.height * TILE) / 2;
    this.centre = new Phaser.Math.Vector2(isoX(cx, cy), isoY(cx, cy));
    const lowWalls = cutaway(def.grid);
    def.grid.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '.') this.flat(`floor${(x + y) & 1}`, x, y, -3e5);
      else if (c === '#') this.tall(lowWalls[y]![x] ? 'wallLow' : 'wall', x, y);
    }));
    this.flat('exit', def.exit.x, def.exit.y, -2e5);
    const beam = this.sprite('beam', isoX(mid(def.exit.x), mid(def.exit.y)), isoY(mid(def.exit.x), mid(def.exit.y)), 1)
      .setDepth(isoDepth(mid(def.exit.x), mid(def.exit.y))).setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: beam, alpha: 0.45, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.plates = def.plates.map((p) => this.flat('plate0', p.x, p.y, -2e5));
    this.doors = def.doors.map((d) => ({ shut: this.tall('door', d.x, d.y), open: this.flat('doorOpen', d.x, d.y, -2e5) }));
    this.shadow = this.sprite('shadow', 0, 0, 0.5).setDepth(-1e5);
    this.recRing = this.sprite('ring', 0, 0, 0.5).setDepth(-0.9e5).setTint(ORANGE);
    this.player = this.sprite('zero4', 0, 0, 0.9);
    this.update(1);
  }
  private sprite(key: string, x: number, y: number, originY: number) {
    const o = this.scene.add.image(x, y, key).setOrigin(0.5, originY).setScale(TEX_SCALE);
    this.all.push(o);
    return o;
  }
  private flat(key: string, tx: number, ty: number, depth: number) {
    return this.sprite(key, isoX(mid(tx), mid(ty)), isoY(mid(tx), mid(ty)), 0.5).setDepth(depth);
  }
  private tall(key: string, tx: number, ty: number) {
    return this.sprite(key, isoX(mid(tx), mid(ty)), isoY(mid(tx), mid(ty)) + TH / 2, 1).setDepth(isoDepth(mid(tx), mid(ty)));
  }

  /** alpha: fraction between the previous and current tick. */
  update(alpha: number): void {
    const { state: s, prevX, prevY } = this.session;
    const x = prevX + (s.x - prevX) * alpha, y = prevY + (s.y - prevY) * alpha;
    const bob = s.moving && !s.won ? Math.abs(Math.sin(s.tick * 0.25)) * 3 : 0;
    this.player.setTexture(`zero${s.facing}`).setPosition(isoX(x, y), isoY(x, y) - bob).setDepth(isoDepth(x, y));
    this.shadow.setPosition(isoX(x, y), isoY(x, y));
    this.focus.set((isoX(x, y) + this.centre.x) / 2, (isoY(x, y) + this.centre.y) / 2);
    this.recRing.setVisible(!!s.recording).setPosition(isoX(x, y), isoY(x, y));
    s.plates.forEach((down, i) => this.plates[i]!.setTexture(down ? 'plate1' : 'plate0'));
    this.doors.forEach((d, i) => { d.shut.setVisible(!s.doors[i]); d.open.setVisible(s.doors[i]!); });
    for (const e of s.echoes) this.updateEcho(e, alpha);
    for (const [id, v] of this.echoes) {
      if (s.echoes.some((e) => e.id === id)) continue;
      v.body.destroy(); v.ring.destroy();
      this.echoes.delete(id);
    }
  }
  private updateEcho(e: EchoState, alpha: number): void {
    let v = this.echoes.get(e.id);
    if (!v) {
      v = {
        facing: 4,
        body: this.sprite('zero4', 0, 0, 0.9).setTint(CYAN),
        ring: this.sprite('ring', 0, 0, 0.5).setTint(CYAN).setDepth(-0.9e5),
      };
      this.echoes.set(e.id, v);
    }
    const p = Math.max(0, e.cursor - 1);
    const dx = echoX(e) - e.xs[p]!, dy = echoY(e) - e.ys[p]!;
    const holding = e.cursor === e.xs.length - 1;
    const x = holding ? echoX(e) : e.xs[p]! + dx * alpha, y = holding ? echoY(e) : e.ys[p]! + dy * alpha;
    if (dx || dy) v.facing = directionOf((dx + dy < 0 ? 1 : dx + dy > 0 ? 2 : 0) | (dx - dy < 0 ? 4 : dx - dy > 0 ? 8 : 0));
    // Blink through the final second so losing a plate is never a surprise.
    const expiring = holding && e.holdLeft >= 0 && e.holdLeft < 60 && (e.holdLeft >> 3) & 1;
    v.body.setTexture(`zero${v.facing}`).setPosition(isoX(x, y), isoY(x, y)).setDepth(isoDepth(x, y) - 1).setAlpha(expiring ? 0.25 : 0.68);
    v.ring.setPosition(isoX(x, y), isoY(x, y));
  }
  onEvent(e: SimEvent): void {
    const pulse = (x: number, y: number, tint: number) => {
      const o = this.sprite('ring', isoX(x, y), isoY(x, y), 0.5).setTint(tint).setDepth(-0.8e5);
      this.scene.tweens.add({ targets: o, scale: 2.2 * TEX_SCALE, alpha: 0, duration: 420, onComplete: () => o.destroy() });
    };
    const s = this.session.state, def = this.session.level.def;
    if (e.type === 'recordStart') pulse(s.x, s.y, ORANGE);
    else if (e.type === 'echoStart') pulse(s.x, s.y, CYAN);
    else if (e.type === 'plateDown') pulse(mid(def.plates[e.index]!.x), mid(def.plates[e.index]!.y), CYAN);
    else if (e.type === 'doorOpen') pulse(mid(def.doors[e.index]!.x), mid(def.doors[e.index]!.y), 0x5dffc8);
    else if (e.type === 'echoFracture') {
      const v = this.echoes.get(e.id);
      if (v) { const o = this.sprite('ring', v.body.x, v.body.y, 0.5).setTint(ORANGE); this.scene.tweens.add({ targets: o, scale: 2, alpha: 0, duration: 500, onComplete: () => o.destroy() }); }
    }
  }
  destroy(): void {
    this.scene.tweens.killAll();
    this.all.forEach((o) => o.destroy());
    this.echoes.clear();
  }
}
