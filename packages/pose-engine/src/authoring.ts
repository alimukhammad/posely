import { computeAll } from './features';
import { BODY_POINTS, ghostToPoints } from './landmarks';
import { buildSkeleton, normalizeGhost, type SkeletonParams } from './skeleton';
import type { Context, Facing, FeatureId, Pose, PoseSet, ShotMode, Target, Tier } from './types';

export interface PoseSpec {
  id: string;
  name: string;
  contexts: Context[];
  shot: ShotMode;
  difficulty: 1 | 2 | 3;
  tier: Tier;
  set?: PoseSet;
  facing?: Facing;
  tips: string[];
  skeleton: SkeletonParams;
  /** Features to score, with optional weight and tolerance. Target values come from the skeleton. */
  score: Partial<Record<FeatureId, { w?: number; tol?: number }>>;
}

const GHOST_POINTS: Record<ShotMode, readonly number[]> = {
  full: BODY_POINTS,
  half: BODY_POINTS.filter((i) => i < 25),
  selfie: [0, 2, 5, 7, 8, 11, 12],
};

/** Automatic checks (Tech spec §4): shoulders + forearms on body poses, leg ratio on full body. */
const AUTO: Record<ShotMode, Partial<Record<FeatureId, number>>> = {
  // Low weights: they catch a raised arm or a seated pose without drowning out
  // the few features that define each pose. legRatio is higher because
  // sitting vs standing is otherwise invisible from the front.
  full: { leftShoulder: 0.5, rightShoulder: 0.5, leftForearm: 0.5, rightForearm: 0.5, legRatio: 1.2 },
  half: { leftShoulder: 0.5, rightShoulder: 0.5, leftForearm: 0.5, rightForearm: 0.5 },
  selfie: {},
};

const round1 = (v: number): number => Math.round(v * 10) / 10 || 0; // no -0 in the JSON

/** Build a Pose (targets + ghost) from a stick-figure spec, so both always agree. */
export function authorPose(spec: PoseSpec): Pose {
  const ghost = normalizeGhost(buildSkeleton(spec.skeleton), GHOST_POINTS[spec.shot]);
  const values = computeAll(ghostToPoints(ghost));
  const wanted: Partial<Record<FeatureId, { w?: number; tol?: number }>> = { ...spec.score };
  for (const [id, w] of Object.entries(AUTO[spec.shot]) as [FeatureId, number][]) {
    if (!wanted[id]) wanted[id] = { w };
  }
  const targets: Partial<Record<FeatureId, Target>> = {};
  for (const [id, opt] of Object.entries(wanted) as [FeatureId, { w?: number; tol?: number }][]) {
    const v = values[id];
    if (v === undefined) throw new Error(`${spec.id}: feature ${id} cannot be computed from the ${spec.shot} ghost`);
    const t: Target = { deg: round1(v), w: opt.w ?? 1 };
    if (opt.tol !== undefined) t.tol = opt.tol;
    targets[id] = t;
  }
  const pose: Pose = {
    id: spec.id,
    version: 1,
    name: spec.name,
    contexts: spec.contexts,
    shot: spec.shot,
    difficulty: spec.difficulty,
    tier: spec.tier,
    tips: spec.tips,
    targets,
    ghost,
  };
  if (spec.set) pose.set = spec.set;
  if (spec.facing) pose.facing = spec.facing;
  return pose;
}
