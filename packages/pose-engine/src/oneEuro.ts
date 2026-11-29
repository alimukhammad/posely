/** One Euro filter (Casiez et al.) for a single scalar signal. */
export class OneEuroFilter {
  private xPrev: number | undefined;
  private dxPrev = 0;
  private tPrev: number | undefined;

  constructor(
    private readonly minCutoff = 1.0,
    private readonly beta = 0.01,
    private readonly dCutoff = 1.0,
  ) {}

  private static alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  /** @param x raw value  @param tSec timestamp in seconds */
  filter(x: number, tSec: number): number {
    if (this.xPrev === undefined || this.tPrev === undefined) {
      this.xPrev = x;
      this.tPrev = tSec;
      return x;
    }
    let dt = tSec - this.tPrev;
    if (!(dt > 0)) dt = 1 / 30;
    const dx = (x - this.xPrev) / dt;
    const aD = OneEuroFilter.alpha(this.dCutoff, dt);
    const edx = aD * dx + (1 - aD) * this.dxPrev;
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const a = OneEuroFilter.alpha(cutoff, dt);
    const out = a * x + (1 - a) * this.xPrev;
    this.xPrev = out;
    this.dxPrev = edx;
    this.tPrev = tSec;
    return out;
  }

  reset(): void {
    this.xPrev = undefined;
    this.tPrev = undefined;
    this.dxPrev = 0;
  }
}

/** One Euro filter pair for a 2D point. */
export class PointFilter {
  private readonly fx: OneEuroFilter;
  private readonly fy: OneEuroFilter;

  constructor(minCutoff = 1.0, beta = 0.01) {
    this.fx = new OneEuroFilter(minCutoff, beta);
    this.fy = new OneEuroFilter(minCutoff, beta);
  }

  filter(x: number, y: number, tSec: number): { x: number; y: number } {
    return { x: this.fx.filter(x, tSec), y: this.fy.filter(y, tSec) };
  }

  reset(): void {
    this.fx.reset();
    this.fy.reset();
  }
}
