import Phaser from 'phaser';
import type { Session } from '../app/session';
import { TILE } from '../core/constants';
import { hazardPosition } from '../core/level';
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
  private readonly cables: { plate: number; line: Phaser.GameObjects.Graphics }[] = [];
  private readonly drones: { body: Phaser.GameObjects.Image; zone: Phaser.GameObjects.Image }[] = [];
  private readonly exitMarker: Phaser.GameObjects.Image;
  private readonly exit: Phaser.Math.Vector2;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    this.exit = new Phaser.Math.Vector2(isoX(mid(def.exit.x), mid(def.exit.y)), isoY(mid(def.exit.x), mid(def.exit.y)));
    this.drawCables();
    this.drawHazardPaths();
    this.flat('exit', def.exit.x, def.exit.y, -2e5);
    const beam = this.sprite('beam', isoX(mid(def.exit.x), mid(def.exit.y)), isoY(mid(def.exit.x), mid(def.exit.y)), 1)
      .setDepth(isoDepth(mid(def.exit.x), mid(def.exit.y))).setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: beam, alpha: 0.45, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.plates = def.plates.map((p) => this.flat('plate0', p.x, p.y, -2e5));
    this.doors = def.doors.map((d) => ({ shut: this.tall('door', d.x, d.y), open: this.flat('doorOpen', d.x, d.y, -2e5) }));
    this.shadow = this.sprite('shadow', 0, 0, 0.5).setDepth(-1e5);
    this.recRing = this.sprite('ring', 0, 0, 0.5).setDepth(-0.9e5).setTint(ORANGE);
    this.player = this.sprite('zero4', 0, 0, 0.9);
    this.exitMarker = this.sprite('marker', 0, 0, 0.5).setDepth(2e6);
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

  /** Floor cables show which plates feed which door. */
  private drawCables(): void {
    const { def } = this.session.level;
    for (const d of def.doors) {
      const inVerticalWall = def.grid[d.y - 1]?.[d.x] === '#';
      for (const id of d.requires) {
        const plate = def.plates.findIndex((p) => p.id === id), p = def.plates[plate]!;
        // Arrive square to the wall the door sits in.
        const corner = inVerticalWall ? [p.x, d.y] : [d.x, p.y];
        const line = this.scene.add.graphics().setDepth(-2.5e5);
        line.lineStyle(3, CYAN, 1).beginPath()
          .moveTo(isoX(mid(p.x), mid(p.y)), isoY(mid(p.x), mid(p.y)))
          .lineTo(isoX(mid(corner[0]!), mid(corner[1]!)), isoY(mid(corner[0]!), mid(corner[1]!)))
          .lineTo(isoX(mid(d.x), mid(d.y)), isoY(mid(d.x), mid(d.y))).strokePath();
        this.all.push(line);
        this.cables.push({ plate, line });
      }
    }
  }
  private drawHazardPaths(): void {
    for (const h of this.session.level.hazards) {
      const line = this.scene.add.graphics().setDepth(-2.4e5).lineStyle(2, ORANGE, 0.45).beginPath();
      h.xs.forEach((x, i) => (i ? line.lineTo(isoX(x, h.ys[i]!), isoY(x, h.ys[i]!)) : line.moveTo(isoX(x, h.ys[i]!), isoY(x, h.ys[i]!))));
      line.strokePath();
      this.all.push(line);
      this.drones.push({ zone: this.sprite('danger', 0, 0, 0.5).setDepth(-1.5e5), body: this.sprite('drone', 0, 0, 0.5) });
    }
  }
  private updateDrones(alpha: number): void {
    const { state: s, level } = this.session;
    level.hazards.forEach((h, i) => {
      const a = hazardPosition(h, Math.max(0, s.hazardClock - 1)), b = hazardPosition(h, s.hazardClock);
      const x = a.x + (b.x - a.x) * alpha, y = a.y + (b.y - a.y) * alpha;
      const v = this.drones[i]!;
      v.zone.setPosition(isoX(x, y), isoY(x, y));
      v.body.setPosition(isoX(x, y), isoY(x, y) - 30 - Math.sin(s.hazardClock * 0.12) * 2).setDepth(isoDepth(x, y) + 1);
    });
  }
  /** Points at the exit from the screen edge while it is out of view. */
  private updateExitMarker(): void {
    const cam = this.scene.cameras.main, v = cam.worldView;
    const inset = Math.min(v.width, v.height) * 0.09;
    const x = Phaser.Math.Clamp(this.exit.x, v.left + inset, v.right - inset);
    // Leaves room for the HUD bars above and below.
    const y = Phaser.Math.Clamp(this.exit.y, v.top + inset * 2.6, v.bottom - inset * 2.6);
    const away = x !== this.exit.x || this.exit.y < v.top || this.exit.y > v.bottom;
    this.exitMarker.setVisible(away && !this.session.state.won).setPosition(x, y).setRotation(Math.atan2(this.exit.y - y, this.exit.x - x));
  }

  /** alpha: fraction between the previous and current tick. */
  update(alpha: number): void {
    const { state: s, prevX, prevY } = this.session;
    const x = prevX + (s.x - prevX) * alpha, y = prevY + (s.y - prevY) * alpha;
    const bob = s.moving && !s.won ? Math.abs(Math.sin(s.tick * 0.25)) * 3 : 0;
    this.player.setTexture(`zero${s.facing}`).setPosition(isoX(x, y), isoY(x, y) - bob).setDepth(isoDepth(x, y)).setVisible(!s.dead);
    this.shadow.setPosition(isoX(x, y), isoY(x, y)).setVisible(!s.dead);
    this.focus.set(isoX(x, y) * 0.75 + this.centre.x * 0.25, isoY(x, y) * 0.75 + this.centre.y * 0.25);
    this.recRing.setVisible(!!s.recording).setPosition(isoX(x, y), isoY(x, y));
    this.updateDrones(alpha);
    this.updateExitMarker();
    for (const c of this.cables) c.line.setAlpha(s.plates[c.plate] ? 1 : 0.35);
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
    if (e.type === 'death') this.shatter();
    if (e.type === 'respawn') pulse(s.x, s.y, 0xffffff);
    if (e.type === 'recordStart') pulse(s.x, s.y, ORANGE);
    else if (e.type === 'echoStart') pulse(s.x, s.y, CYAN);
    else if (e.type === 'plateDown') pulse(mid(def.plates[e.index]!.x), mid(def.plates[e.index]!.y), CYAN);
    else if (e.type === 'doorOpen') pulse(mid(def.doors[e.index]!.x), mid(def.doors[e.index]!.y), 0x5dffc8);
    else if (e.type === 'echoFracture') {
      const v = this.echoes.get(e.id);
      if (v) { const o = this.sprite('ring', v.body.x, v.body.y, 0.5).setTint(ORANGE); this.scene.tweens.add({ targets: o, scale: 2, alpha: 0, duration: 500, onComplete: () => o.destroy() }); }
    }
  }
  private shatter(): void {
    const { x, y } = this.session.state;
    if (!this.calm) this.scene.cameras.main.shake(140, 0.006);
    for (let i = 0; i < 14; i++) {
      const o = this.sprite('shard', isoX(x, y), isoY(x, y) - 20, 0.5).setDepth(1e6).setTint(i % 3 ? CYAN : ORANGE);
      const a = (i / 14) * Math.PI * 2, r = 30 + (i % 4) * 14;
      this.scene.tweens.add({ targets: o, x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r * 0.6, alpha: 0, angle: 180, duration: 520, ease: 'Cubic.out', onComplete: () => o.destroy() });
    }
  }
  destroy(): void {
    this.scene.tweens.killAll();
    this.all.forEach((o) => o.destroy());
    this.echoes.clear();
  }
}
