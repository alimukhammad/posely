import type { FrameSize, Landmark, Pt } from './types';

/** MediaPipe Pose landmark indexes used by Posely (user's own left/right). */
export const LM = {
  nose: 0,
  leftEye: 2,
  rightEye: 5,
  leftEar: 7,
  rightEar: 8,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

/** The 17 body points Posely draws and scores (no fingers, no face mesh). */
export const BODY_POINTS: readonly number[] = Object.values(LM);

export const LANDMARK_COUNT = 33;

export const BONES: readonly (readonly [number, number])[] = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

export const VISIBILITY_MIN = 0.6;
const EDGE = 0.02;

export function isInFrame(l: Landmark): boolean {
  return l.x >= -EDGE && l.x <= 1 + EDGE && l.y >= -EDGE && l.y <= 1 + EDGE;
}

/** A landmark is "known" when it is visible enough and inside the frame. */
export function isKnown(l: Landmark | undefined): l is Landmark {
  if (!l) return false;
  if ((l.visibility ?? 1) < VISIBILITY_MIN) return false;
  return isInFrame(l);
}

/** Convert normalized landmarks to pixel space; unknown landmarks become null. */
export function toPixels(lms: readonly Landmark[], frame: FrameSize): (Pt | null)[] {
  const out: (Pt | null)[] = new Array(LANDMARK_COUNT).fill(null);
  for (let i = 0; i < LANDMARK_COUNT; i++) {
    const l = lms[i];
    if (isKnown(l)) out[i] = { x: l.x * frame.width, y: l.y * frame.height };
  }
  return out;
}

/** Turn a ghost record (index → [x, y]) into a sparse point array. */
export function ghostToPoints(ghost: Record<string, [number, number]>): (Pt | null)[] {
  const out: (Pt | null)[] = new Array(LANDMARK_COUNT).fill(null);
  for (const [k, v] of Object.entries(ghost)) {
    const i = Number(k);
    if (Number.isInteger(i) && i >= 0 && i < LANDMARK_COUNT) out[i] = { x: v[0], y: v[1] };
  }
  return out;
}
