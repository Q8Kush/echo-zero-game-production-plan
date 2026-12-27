import { TILE } from '../core/constants';
export const TW = 96;
export const TH = 48;
/** World units to isometric screen pixels (2:1 dimetric). */
export const isoX = (x: number, y: number) => ((x - y) / TILE) * (TW / 2);
export const isoY = (x: number, y: number) => ((x + y) / TILE) * (TH / 2);
/** Painter's order: larger x+y is nearer the camera. */
export const isoDepth = (x: number, y: number) => x + y;
