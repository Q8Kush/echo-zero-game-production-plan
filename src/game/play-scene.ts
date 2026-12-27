import Phaser from 'phaser';
import { FixedStep } from '../app/fixed-step';
import { Session } from '../app/session';
import { TICK_RATE } from '../core/constants';
import type { InputManager } from '../input/input-manager';
import { LEVELS } from '../levels';
import type { Hud } from '../ui/hud';
import { LevelView } from './level-view';
import { createTextures, TEX_SCALE } from './textures';

export class PlayScene extends Phaser.Scene {
  session!: Session;
  levelIndex = 0;
  /** Frame timestamps, only kept while benchmarking. */
  frames: number[] | null = null;
  private view!: LevelView;
  private readonly clock = new FixedStep(1000 / TICK_RATE);
  private last = 0;
  private crowd: Phaser.GameObjects.Image[] = [];

  constructor(private readonly controls: InputManager, private readonly hud: () => Hud, private readonly bench: number) { super('play'); }

  create(): void {
    createTextures(this);
    this.loadLevel(0);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fit, this);
    // Benchmark: N independently moving, depth-sorted sprites. Mirrors poc/godot/main.gd.
    for (let i = 0; i < this.bench; i++) this.crowd.push(this.add.image(0, 0, `zero${i % 8}`).setScale(TEX_SCALE * 0.5));
    if (this.bench) this.frames = [];
  }
  loadLevel(index: number): void {
    this.levelIndex = (index + LEVELS.length) % LEVELS.length;
    this.view?.destroy();
    this.session = new Session(LEVELS[this.levelIndex]!);
    this.view = new LevelView(this, this.session);
    this.restart();
  }
  restart(): void {
    this.session.restart();
    this.controls.clear();
    this.clock.reset();
    this.last = performance.now();
    this.view.update(1);
    this.fit();
    this.cameras.main.startFollow(this.view.focus, false, 0.12, 0.12);
    this.cameras.main.centerOn(this.view.focus.x, this.view.focus.y);
  }
  private fit(): void {
    const { width, height } = this.scale;
    // Show ~8 tiles across on phones and ~11 on desktop, whatever the pixel density.
    this.cameras.main.setZoom(Math.min(width / 760, height / 480));
  }
  override update(): void {
    const now = performance.now();
    this.frames?.push(now);
    const alpha = this.clock.advance(now - this.last, () => {
      for (const e of this.session.tick(this.controls.sample())) this.view.onEvent(e);
    });
    this.last = now;
    this.view.update(alpha);
    const t = this.session.state.tick;
    this.crowd.forEach((o, i) => {
      const a = i * 2.399 + t * 0.01, r = 20 + (i % 100) * 3;
      const y = Math.sin(a) * r * 0.5;
      o.setPosition(this.view.player.x + Math.cos(a) * r, this.view.player.y + y).setDepth(1e5 + y);
    });
    this.hud().update(this.session, this.levelIndex);
  }
}
