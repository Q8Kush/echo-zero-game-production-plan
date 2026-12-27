import type Phaser from 'phaser';
import { TH, TW } from './iso';

/** Prototype art, drawn in code. Not final assets: see docs/ASSETS.md. */
const S = 2; // supersampled so high-DPI screens and zoom stay crisp
export const TEX_SCALE = 1 / S;
export const WALL_H = 34;
/** Walls and doors that would hide floor behind them are cut down to these heights. */
const LOW_H = 8, DOOR_H = 16;

type Ctx = CanvasRenderingContext2D;
function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): void {
  const tex = scene.textures.createCanvas(key, w * S, h * S)!;
  const c = tex.getContext();
  c.scale(S, S);
  draw(c);
  tex.refresh();
}
function poly(c: Ctx, pts: number[], fill?: string | CanvasGradient, stroke?: string, lw = 1): void {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) i ? c.lineTo(pts[i]!, pts[i + 1]!) : c.moveTo(pts[0]!, pts[1]!);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
const W = TW, H = TH;
const diamond = (k: number, oy = 0) => {
  const dx = (W / 2) * (1 - k), dy = (H / 2) * (1 - k);
  return [W / 2, dy + oy, W - dx, H / 2 + oy, W / 2, H - dy + oy, dx, H / 2 + oy];
};
function block(c: Ctx, h: number, top: string, left: string, right: string, edge: string): void {
  poly(c, [0, H / 2, W / 2, H, W / 2, H + h, 0, H / 2 + h], left);
  poly(c, [W, H / 2, W / 2, H, W / 2, H + h, W, H / 2 + h], right);
  poly(c, diamond(1), top, edge, 1);
}

export function createTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('floor0')) return;
  ['#1b2742', '#1e2b49'].forEach((color, i) => make(scene, `floor${i}`, W, H, (c) => {
    poly(c, diamond(1), color, '#2c3d63', 1);
    poly(c, diamond(0.86), undefined, '#24345a', 1);
  }));
  make(scene, 'wall', W, H + WALL_H, (c) => {
    block(c, WALL_H, '#4a5f8f', '#26365c', '#1a2747', '#7288bb');
    poly(c, diamond(0.72), '#41557f');
  });
  make(scene, 'wallLow', W, H + LOW_H, (c) => {
    block(c, LOW_H, '#3a4c78', '#26365c', '#1a2747', '#5f75a8');
  });
  for (const on of [0, 1]) make(scene, `plate${on}`, W, H, (c) => {
    c.shadowColor = '#35e3ff'; c.shadowBlur = on ? 14 * S : 0;
    poly(c, diamond(0.74), on ? '#35e3ff' : '#12324a', '#35e3ff', 2.5);
    c.shadowBlur = 0;
    poly(c, diamond(0.42), on ? '#d9fbff' : '#1c5470');
  });
  // The door sits flush in a wall line; orange means "blocked", matching the hazard language.
  make(scene, 'door', W, H + DOOR_H, (c) => {
    block(c, DOOR_H, '#ffb068', '#a1511a', '#7a3a10', '#ffd9b0');
    poly(c, diamond(0.6), '#7a3a10', '#ffe2c2', 1.5);
  });
  make(scene, 'doorOpen', W, H, (c) => poly(c, diamond(0.88), '#10302f', '#5dffc8', 2));
  make(scene, 'exit', W, H, (c) => {
    c.shadowColor = '#fff'; c.shadowBlur = 10 * S;
    poly(c, diamond(0.8), '#dff6ff', '#ffffff', 2);
    c.shadowBlur = 0;
    poly(c, diamond(0.5), '#7fb6d6');
    poly(c, diamond(0.24), '#ffffff');
  });
  // Drone: orange throughout, because orange always means danger.
  make(scene, 'drone', 64, 52, (c) => {
    c.shadowColor = '#ff9a3d'; c.shadowBlur = 10 * S;
    poly(c, [32, 6, 58, 24, 32, 42, 6, 24], '#5a2a12', '#ff9a3d', 2.5);
    c.shadowBlur = 0;
    poly(c, [32, 12, 48, 24, 32, 36, 16, 24], '#8f4416');
    c.fillStyle = '#ffe2c2'; c.beginPath(); c.arc(32, 24, 6.5, 0, 7); c.fill();
    c.fillStyle = '#ff5a1f'; c.beginPath(); c.arc(32, 24, 3.5, 0, 7); c.fill();
  });
  make(scene, 'danger', W, H, (c) => poly(c, diamond(0.6), 'rgba(255,120,40,.38)', '#ff9a3d', 2));
  make(scene, 'shard', 10, 10, (c) => poly(c, [5, 0, 10, 5, 5, 10, 0, 5], '#ffffff'));
  make(scene, 'marker', 44, 44, (c) => {
    c.fillStyle = 'rgba(10,16,32,.8)'; c.strokeStyle = '#fff'; c.lineWidth = 2;
    c.beginPath(); c.arc(22, 22, 19, 0, 7); c.fill(); c.stroke();
    // Long and notched: a plain triangle looks the same when turned by 120 degrees.
    poly(c, [8, 14, 36, 22, 8, 30, 15, 22], '#ffffff');
  });
  make(scene, 'beam', 40, 120, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 120);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(200,240,255,.55)');
    c.fillStyle = g; c.fillRect(6, 0, 28, 120);
  });
  make(scene, 'shadow', 48, 24, (c) => {
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(24, 12, 20, 9, 0, 0, 7); c.fill();
  });
  make(scene, 'ring', 64, 32, (c) => {
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.ellipse(32, 16, 27, 12, 0, 0, 7); c.stroke();
  });
  // ZERO, seen from eight sides. Drawn near-white so echoes can be tinted cyan.
  for (let f = 0; f < 8; f++) make(scene, `zero${f}`, 48, 72, (c) => {
    const a = (f * Math.PI) / 4, sx = Math.sin(a), front = -Math.cos(a);
    const body = c.createLinearGradient(8, 0, 40, 0);
    body.addColorStop(0, '#ffffff'); body.addColorStop(0.55, '#dbe6f7'); body.addColorStop(1, '#8ea3c6');
    // coat
    poly(c, [17, 30, 31, 30, 38, 60, 24, 66, 10, 60], body, '#33435f', 1.5);
    c.strokeStyle = '#33435f'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(24 + sx * 5, 32); c.lineTo(24 + sx * 8, 62); if (front > -0.3) c.stroke();
    // head
    c.fillStyle = body; c.strokeStyle = '#33435f'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(24, 19, 12.5, 0, 7); c.fill(); c.stroke();
    // visor, visible only when the face is turned to the camera
    if (front > -0.5) {
      const w = 8 * Math.max(0.45, 1 - Math.abs(sx) * 0.5);
      c.fillStyle = '#0a1020';
      c.beginPath(); c.ellipse(24 + sx * 6.5, 19 + front * 2, w, 4.6, 0, 0, 7); c.fill();
      c.fillStyle = '#35e3ff';
      c.beginPath(); c.ellipse(24 + sx * 7, 19 + front * 2, w * 0.62, 1.8, 0, 0, 7); c.fill();
    }
  });
}
