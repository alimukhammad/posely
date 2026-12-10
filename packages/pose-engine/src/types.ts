export type ShotMode = 'full' | 'half' | 'selfie';
export type Facing = 'front' | 'three-quarter' | 'side';
export type Tier = 'free' | 'pro';
/** Body-language set a pose belongs to (decided 2026-12-10). */
export const POSE_SETS = ['women', 'men'] as const;
export type PoseSet = (typeof POSE_SETS)[number];

export const CONTEXTS = [
  'sitting',
  'travel',
  'events',
  'fitness',
  'beach',
  'city',
  'casual',
  'date-night',
  'headshot',
  'selfie',
] as const;
export type Context = (typeof CONTEXTS)[number];

/** A MediaPipe landmark: normalized 0–1 image coordinates plus visibility. */
export interface Landmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

/** A point in pixel space (or in a pose's own uniform ghost frame). */
export interface Pt {
  x: number;
  y: number;
}

export interface FrameSize {
  width: number;
  height: number;
}

export const FEATURE_IDS = [
  'leftElbow',
  'rightElbow',
  'leftShoulder',
  'rightShoulder',
  'leftKnee',
  'rightKnee',
  'leftHip',
  'rightHip',
  'leftForearm',
  'rightForearm',
  'leftThigh',
  'rightThigh',
  'shoulderTilt',
  'hipTilt',
  'headTilt',
  'torsoLean',
  'legRatio',
  'headTurn',
  'chinDrop',
] as const;
export type FeatureId = (typeof FEATURE_IDS)[number];

export interface Target {
  /** Target value: degrees for angles, ×100 units for ratio features. */
  deg: number;
  /** Weight, default 1. */
  w?: number;
  /** Tolerance in the same units as deg, default 12. */
  tol?: number;
}

export interface Pose {
  id: string;
  version: number;
  name: string;
  contexts: Context[];
  shot: ShotMode;
  difficulty: 1 | 2 | 3;
  tier: Tier;
  set?: PoseSet;
  facing?: Facing;
  tips: string[];
  targets: Partial<Record<FeatureId, Target>>;
  /** MediaPipe landmark index → [x, y] in the pose's own frame (x and y share one scale). */
  ghost: Record<string, [number, number]>;
}

/** Display state of a joint or limb. `neutral` = visible but not scored by this pose. */
export type JointState = 'good' | 'close' | 'off' | 'unknown' | 'neutral';
