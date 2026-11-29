import { isInFrame, isKnown, VISIBILITY_MIN } from './landmarks';
import type { Landmark, ShotMode } from './types';

export type FramingKind = 'ok' | 'noPerson' | 'lowLight' | 'cutOff' | 'tooFar' | 'offCenter';

export interface Framing {
  kind: FramingKind;
  /** Cue text; null when framing is fine (or a person only just left). */
  text: string | null;
}

export const NO_PERSON_MS = 2000;

const MODE_POINTS: Record<ShotMode, readonly number[]> = {
  full: [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28],
  half: [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24],
  selfie: [0, 2, 5, 7, 8, 11, 12],
};

interface Required {
  points: readonly number[];
  text: string;
}

const REQUIRED: Record<ShotMode, readonly Required[]> = {
  full: [
    { points: [27, 28], text: 'Step back so your feet are visible' },
    { points: [25, 26], text: 'Step back so your knees are visible' },
    { points: [0], text: 'Step back so your head is visible' },
  ],
  half: [
    { points: [23, 24], text: 'Step back so your hips are visible' },
    { points: [0], text: 'Step back so your head is visible' },
  ],
  selfie: [
    { points: [0], text: 'Center your face in the frame' },
    { points: [11, 12], text: 'Hold the camera a bit farther' },
  ],
};

const OK: Framing = { kind: 'ok', text: null };

/** Framing checks for a shot mode; framing cues override posture cues. */
export function checkFraming(lms: readonly Landmark[], mode: ShotMode): Framing {
  // Low light: many points inside the frame but below the visibility gate.
  const pts = MODE_POINTS[mode];
  let dim = 0;
  for (const i of pts) {
    const l = lms[i];
    if (l && isInFrame(l) && (l.visibility ?? 1) < VISIBILITY_MIN) dim++;
  }
  if (dim / pts.length >= 0.5) return { kind: 'lowLight', text: 'Move into the light' };

  for (const r of REQUIRED[mode]) {
    if (r.points.some((i) => !isKnown(lms[i]))) return { kind: 'cutOff', text: r.text };
  }

  const L = (i: number) => lms[i] as Landmark;
  if (mode === 'full') {
    const height = (L(27).y + L(28).y) / 2 - L(0).y;
    if (height < 0.4) return { kind: 'tooFar', text: 'Step a little closer' };
  } else {
    const sw = Math.abs(L(11).x - L(12).x);
    if (mode === 'half' && sw < 0.12) return { kind: 'tooFar', text: 'Step a little closer' };
    if (mode === 'selfie' && sw < 0.2) return { kind: 'tooFar', text: 'Bring the camera a bit closer' };
  }

  const cx = mode === 'full' ? (L(23).x + L(24).x) / 2 : (L(11).x + L(12).x) / 2;
  if (cx < 0.2 || cx > 0.8) return { kind: 'offCenter', text: 'Center yourself in the frame' };
  return OK;
}

/** Adds the "no person for 2 s" rule on top of checkFraming. */
export class FramingTracker {
  private lastSeen: number | null = null;

  update(lms: readonly Landmark[] | null, mode: ShotMode, tMs: number): Framing {
    if (!lms || lms.length === 0) {
      if (this.lastSeen === null) this.lastSeen = tMs;
      const gone = tMs - this.lastSeen >= NO_PERSON_MS;
      return { kind: 'noPerson', text: gone ? 'Step into the frame' : null };
    }
    this.lastSeen = tMs;
    return checkFraming(lms, mode);
  }

  reset(): void {
    this.lastSeen = null;
  }
}
