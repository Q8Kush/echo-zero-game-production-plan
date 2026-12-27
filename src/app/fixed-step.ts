/** Converts variable frame times into whole simulation ticks. Slow frames slow the game; they never change its rules. */
export class FixedStep {
  private acc = 0;
  constructor(private readonly tickMs: number, private readonly maxTicksPerFrame = 6) {}
  /** Runs due ticks and returns the 0..1 fraction towards the next one, for render interpolation. */
  advance(elapsedMs: number, tick: () => void): number {
    this.acc = Math.min(this.acc + Math.max(0, elapsedMs), this.tickMs * this.maxTicksPerFrame);
    // Epsilon absorbs float error so 60 Hz displays do not alternate 0 and 2 ticks.
    while (this.acc >= this.tickMs - 0.05) { this.acc -= this.tickMs; tick(); }
    return Math.min(1, Math.max(0, this.acc / this.tickMs));
  }
  reset(): void { this.acc = 0; }
}
