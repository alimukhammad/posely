import { FEATURES } from './features';
import { NEARLY_THERE } from './score';
import type { FeatureId } from './types';

export const CUE_DWELL_MS = 600;
export const PRAISE_NEARLY = 'Nearly there';
export const PRAISE_PERFECT = 'Perfect — hold it';
export const HOLD_IT = 'Hold it';

/** Words that must never appear in a cue (body-image safety). */
export const BANNED_WORDS = ['wrong', 'bad', 'fat', 'thin', 'slouch', 'ugly'] as const;

export type Direction = 'low' | 'high';

export interface PostureCandidate {
  id: FeatureId;
  direction: Direction;
  /** Weighted miss w·(1 − s). */
  miss: number;
  /** Wording chosen from the actual values (FeatureDef.cue); replaces the low/high text. */
  variant?: string;
  text?: string;
}

/** Dwell key: one per feature and wording. */
export function candidateKey(c: Pick<PostureCandidate, 'id' | 'direction' | 'variant'>): string {
  return `${c.id}:${c.variant ?? c.direction}`;
}

export interface Cue {
  key: string;
  text: string;
  kind: 'posture' | 'framing' | 'praise';
  featureId?: FeatureId;
}

export function cueText(id: FeatureId, direction: Direction): string {
  const def = FEATURES[id];
  return direction === 'low' ? def.low : def.high;
}

export function postureCue(c: Pick<PostureCandidate, 'id' | 'direction' | 'variant' | 'text'>): Cue {
  return { key: candidateKey(c), text: c.text ?? cueText(c.id, c.direction), kind: 'posture', featureId: c.id };
}

/** Largest weighted miss wins; ties keep the first. */
export function topCandidate(cands: readonly PostureCandidate[]): PostureCandidate | null {
  let best: PostureCandidate | null = null;
  for (const c of cands) if (c.miss > 0 && (!best || c.miss > best.miss)) best = c;
  return best;
}

/**
 * Picks one posture cue at a time. A new top cue must stay on top for 600 ms
 * before it replaces the current one, unless the current one is already fixed.
 */
export class CuePicker {
  private current: Cue | null = null;
  private pendingKey: string | null = null;
  private pendingSince = 0;

  pick(cands: readonly PostureCandidate[], tMs: number): Cue | null {
    const top = topCandidate(cands);
    if (!top) {
      this.current = null;
      this.pendingKey = null;
      return null;
    }
    const next = postureCue(top);
    const currentStillOpen =
      this.current !== null && cands.some((c) => c.miss > 0 && candidateKey(c) === this.current?.key);
    if (!this.current || !currentStillOpen) {
      this.current = next;
      this.pendingKey = null;
      return next;
    }
    if (next.key === this.current.key) {
      this.pendingKey = null;
      return this.current;
    }
    if (this.pendingKey !== next.key) {
      this.pendingKey = next.key;
      this.pendingSince = tMs;
      return this.current;
    }
    if (tMs - this.pendingSince >= CUE_DWELL_MS) {
      this.current = next;
      this.pendingKey = null;
    }
    return this.current;
  }

  reset(): void {
    this.current = null;
    this.pendingKey = null;
  }
}

export function praiseFor(score: number | null, matched: boolean): string | null {
  if (matched) return PRAISE_PERFECT;
  if (score !== null && score >= NEARLY_THERE) return PRAISE_NEARLY;
  return null;
}
