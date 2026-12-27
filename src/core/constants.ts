/** All simulation quantities are integers so every JS engine (and any port) agrees bit-for-bit. */
export const TICK_RATE = 60;
export const TILE_SHIFT = 10;
export const TILE = 1 << TILE_SHIFT;
/** Half-extent of the square body used by ZERO and echoes (0.3 tile). */
export const BODY_HALF = 307;
/** Units per tick along one world axis (~4.45 tiles/s), and per component on a world diagonal. */
export const SPEED = 76;
export const SPEED_DIAG = 54;

export const Input = {
  Up: 1, Down: 2, Left: 4, Right: 8,
  Echo: 16, Cancel: 32,
  /** Reserved for Phase 2 so stored replays keep a stable bit layout. */
  Dash: 64, Freeze: 128, Rewind: 256,
} as const;
