import { clamp } from './geometry';
import type { Facing, Target } from './types';

export const DEFAULT_TOL = 12;
export const FULL_MISS = 45;
export const CLOSE_LIMIT = 25;
export const MATCH_ON = 85;
export const MATCH_OFF = 78;
export const NEARLY_THERE = 75;
export const EMA_ALPHA = 0.25;
export const HOLD_MS = 1000;

const FACING_EXTRA: Record<Facing, number> = { front: 0, 'three-quarter': 5, side: 8 };

/** Tolerance for a target, widened for three-quarter and side poses (always below the full miss). */
export function effectiveTol(target: Target, facing: Facing = 'front', miss: number = FULL_MISS): number {
  const base = target.tol ?? DEFAULT_TOL;
  return Math.min(miss - 1, base + FACING_EXTRA[facing]);
}

/**
 * s_i = clamp(1 − (e − tol) / (miss − tol), 0, 1)², so a half miss earns a quarter, not half.
 * `miss` is the error that scores zero: 45° for joint angles, smaller for
 * tilts and ratios, whose natural range is much narrower (see FeatureDef.miss).
 */
export function featureScore(err: number, tol: number, miss: number = FULL_MISS): number {
  const lin = clamp(1 - (err - tol) / (miss - tol), 0, 1);
  return lin * lin;
}

/** Share of the tol→miss band that still counts as "close" (25° of a 12°→45° band). */
const CLOSE_SHARE = (CLOSE_LIMIT - DEFAULT_TOL) / (FULL_MISS - DEFAULT_TOL);

export function classify(err: number, tol: number, miss: number = FULL_MISS): 'good' | 'close' | 'off' {
  if (err <= tol) return 'good';
  const closeLimit = miss === FULL_MISS ? Math.max(CLOSE_LIMIT, tol) : tol + (miss - tol) * CLOSE_SHARE;
  if (err <= closeLimit) return 'close';
  return 'off';
}

/** S = 100 · Σ w·s / Σ w, or null when nothing is scorable. */
export function weightedScore(items: readonly { w: number; s: number }[]): number | null {
  let sw = 0;
  let sws = 0;
  for (const { w, s } of items) {
    sw += w;
    sws += w * s;
  }
  return sw > 0 ? (100 * sws) / sw : null;
}

export type ScoreEvent = 'matched' | 'unmatched' | 'hold';

export interface ScoreState {
  score: number | null;
  matched: boolean;
  events: ScoreEvent[];
}

/** EMA smoothing, match hysteresis (85 on / 78 off) and the 1 s hold event. */
export class ScoreTracker {
  private smoothed: number | null = null;
  private matched = false;
  private matchedSince = 0;
  private holdFired = false;

  update(raw: number | null, tMs: number): ScoreState {
    const events: ScoreEvent[] = [];
    if (raw !== null) {
      this.smoothed = this.smoothed === null ? raw : this.smoothed + EMA_ALPHA * (raw - this.smoothed);
    }
    const s = this.smoothed;
    if (s !== null) {
      if (!this.matched && s >= MATCH_ON) {
        this.matched = true;
        this.matchedSince = tMs;
        this.holdFired = false;
        events.push('matched');
      } else if (this.matched && s < MATCH_OFF) {
        this.matched = false;
        this.holdFired = false;
        events.push('unmatched');
      }
    }
    if (this.matched && !this.holdFired && raw !== null && tMs - this.matchedSince >= HOLD_MS) {
      this.holdFired = true;
      events.push('hold');
    }
    return { score: s === null ? null : Math.round(s), matched: this.matched, events };
  }

  reset(): void {
    this.smoothed = null;
    this.matched = false;
    this.holdFired = false;
  }
}
