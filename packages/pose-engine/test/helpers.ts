import { authorPose, buildSkeleton, ghostToLandmarks, normalizeGhost, type Landmark, type Pose, type SkeletonParams } from '../src';

export const SQUARE = { width: 1000, height: 1000 };

export function standingPose(overrides: Partial<Pose> = {}): Pose {
  return {
    ...authorPose({
      id: 'test-stand',
      name: 'Test stand',
      contexts: ['casual'],
      shot: 'full',
      difficulty: 1,
      tier: 'free',
      tips: [],
      skeleton: { leftUpperArm: 45, leftForearm: -55, headTilt: 5 },
      score: { leftElbow: {}, rightElbow: {}, headTilt: {}, shoulderTilt: {}, torsoLean: {} },
    }),
    ...overrides,
  };
}

export function landmarksFor(params: SkeletonParams, keep?: readonly number[]): Landmark[] {
  return ghostToLandmarks(normalizeGhost(buildSkeleton(params), keep));
}

/** Run a coach for n frames at 30 fps and return the last frame. */
export function run<T>(n: number, step: (tMs: number) => T): T {
  let last!: T;
  for (let i = 0; i < n; i++) last = step(i * 33);
  return last;
}
