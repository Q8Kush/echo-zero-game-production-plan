import Phaser from 'phaser';
import { Input } from './core/constants';
import { hashState } from './core/sim';
import { simulate, verifyReplay, decodeInputs } from './core/replay';
import { compileLevel } from './core/level';
import { PlayScene } from './game/play-scene';
import { InputManager } from './input/input-manager';
import { LEVELS } from './levels';
import { Hud } from './ui/hud';
import type { Lang } from './ui/i18n';
import { attachTouchStick } from './ui/touch-stick';

const params = new URLSearchParams(location.search);
const input = new InputManager();
input.attach(window);

const parent = document.getElementById('game')!;
// Phaser has no DPR option: size the canvas in device pixels and scale it down with CSS. Capped to protect fill rate.
const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
const scene = new PlayScene(input, () => hud, Number(params.get('bench')) || 0);
const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent,
  backgroundColor: '#0a1020',
  scale: { mode: Phaser.Scale.NONE, width: innerWidth * dpr(), height: innerHeight * dpr(), zoom: 1 / dpr() },
  audio: { noAudio: true },
  scene,
});
window.addEventListener('resize', () => {
  game.scale.setZoom(1 / dpr());
  game.scale.resize(innerWidth * dpr(), innerHeight * dpr());
});

const hud: Hud = new Hud(document.getElementById('hud')!, {
  echo: () => input.tap(Input.Echo),
  cancel: () => input.tap(Input.Cancel),
  restart: () => scene.restart(),
  next: () => scene.loadLevel(scene.levelIndex + 1),
  language: () => {},
}, (params.get('lang') === 'ar' ? 'ar' : 'en') satisfies Lang);
attachTouchStick(parent, (x, y) => input.setStick(x, y));

window.addEventListener('keydown', (e) => { if (e.code === 'KeyR' && !e.repeat) scene.restart(); });

// Read-only probe for the automated tests; exposes no way to change a result.
Object.assign(window, {
  __EZ: { scene, LEVELS, hashState, simulate, verifyReplay, decodeInputs, compileLevel, booted: () => !!scene.session },
});
