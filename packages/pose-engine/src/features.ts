import { angleAt, dist, limbDir, mid, tilt, toDeg, wrapDeg } from './geometry';
import type { FeatureId, Pt, ShotMode } from './types';

export type FeatureKind = 'angle' | 'dir' | 'tilt' | 'lean' | 'ratio';

export interface FeatureDef {
  id: FeatureId;
  kind: FeatureKind;
  /** Landmarks that must be known to compute the feature. */
  points: readonly number[];
  /** Joints colored by this feature's state. */
  joints: readonly number[];
  /** Candidate landmarks for the direction arrow (the one farthest from the ghost wins). */
  arrow: readonly number[];
  /** Shot modes in which the feature is scored. */
  modes: readonly ShotMode[];
  /** Cue when the current value is below the target. */
  low: string;
  /** Cue when the current value is above the target. */
  high: string;
  compute: (p: (i: number) => Pt) => number;
}

const ALL: readonly ShotMode[] = ['full', 'half', 'selfie'];
const BODY: readonly ShotMode[] = ['full', 'half'];
const FULL: readonly ShotMode[] = ['full'];

type Side = 'left' | 'right';
const IDX = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
} as const;

function sided(side: Side): FeatureDef[] {
  const j = IDX[side];
  const S = side;
  return [
    {
      id: `${S}Elbow` as FeatureId,
      kind: 'angle',
      points: [j.shoulder, j.elbow, j.wrist],
      joints: [j.elbow],
      arrow: [j.wrist],
      modes: ALL,
      low: `Relax your ${S} arm`,
      high: `Bend your ${S} arm more`,
      compute: (p) => angleAt(p(j.shoulder), p(j.elbow), p(j.wrist)),
    },
    {
      id: `${S}Shoulder` as FeatureId,
      kind: 'angle',
      points: [j.hip, j.shoulder, j.elbow],
      joints: [j.shoulder],
      arrow: [j.elbow],
      modes: BODY,
      low: `Lift your ${S} arm`,
      high: `Lower your ${S} arm`,
      compute: (p) => angleAt(p(j.hip), p(j.shoulder), p(j.elbow)),
    },
    {
      id: `${S}Knee` as FeatureId,
      kind: 'angle',
      points: [j.hip, j.knee, j.ankle],
      joints: [j.knee],
      arrow: [j.ankle],
      modes: FULL,
      low: `Straighten your ${S} leg a bit`,
      high: `Bend your ${S} knee`,
      compute: (p) => angleAt(p(j.hip), p(j.knee), p(j.ankle)),
    },
    {
      id: `${S}Hip` as FeatureId,
      kind: 'angle',
      points: [j.shoulder, j.hip, j.knee],
      joints: [j.hip],
      arrow: [j.knee],
      modes: FULL,
      low: `Open your ${S} hip a bit`,
      high: `Bend more at your ${S} hip`,
      compute: (p) => angleAt(p(j.shoulder), p(j.hip), p(j.knee)),
    },
    {
      id: `${S}Forearm` as FeatureId,
      kind: 'dir',
      points: [j.elbow, j.wrist],
      joints: [j.wrist],
      arrow: [j.wrist],
      modes: ALL,
      low: `Raise your ${S} hand`,
      high: `Lower your ${S} hand`,
      compute: (p) => limbDir(p(j.elbow), p(j.wrist), side),
    },
    {
      id: `${S}Thigh` as FeatureId,
      kind: 'dir',
      points: [j.hip, j.knee],
      joints: [j.knee],
      arrow: [j.knee],
      modes: FULL,
      low: `Lift your ${S} knee`,
      high: `Lower your ${S} knee`,
      compute: (p) => limbDir(p(j.hip), p(j.knee), side),
    },
  ];
}

const CENTER: FeatureDef[] = [
  {
    id: 'shoulderTilt',
    kind: 'tilt',
    points: [11, 12],
    joints: [11, 12],
    arrow: [11, 12],
    modes: ALL,
    low: 'Drop your left shoulder',
    high: 'Drop your right shoulder',
    compute: (p) => tilt(p(11), p(12)),
  },
  {
    id: 'hipTilt',
    kind: 'tilt',
    points: [23, 24],
    joints: [23, 24],
    arrow: [23, 24],
    modes: FULL,
    low: 'Drop your left hip',
    high: 'Drop your right hip',
    compute: (p) => tilt(p(23), p(24)),
  },
  {
    id: 'headTilt',
    kind: 'tilt',
    points: [7, 8],
    joints: [7, 8],
    arrow: [0],
    modes: ALL,
    low: 'Tilt your head left',
    high: 'Tilt your head right',
    compute: (p) => tilt(p(7), p(8)),
  },
  {
    id: 'torsoLean',
    kind: 'lean',
    points: [11, 12, 23, 24],
    joints: [11, 12],
    arrow: [11, 12],
    modes: BODY,
    low: 'Lean in slightly',
    high: 'Stand a bit taller',
    compute: (p) => {
      const s = mid(p(11), p(12));
      const h = mid(p(23), p(24));
      return Math.abs(toDeg(Math.atan2(s.x - h.x, h.y - s.y)));
    },
  },
  {
    id: 'legRatio',
    kind: 'ratio',
    points: [11, 12, 23, 24, 25, 26],
    joints: [25, 26],
    arrow: [25, 26],
    modes: FULL,
    low: 'Rise up a little',
    high: 'Sit down a little lower',
    compute: (p) => {
      const torso = dist(mid(p(11), p(12)), mid(p(23), p(24)));
      if (torso === 0) return 0;
      const thigh = (dist(p(23), p(25)) + dist(p(24), p(26))) / 2;
      return (thigh / torso) * 100;
    },
  },
  {
    id: 'headTurn',
    kind: 'ratio',
    points: [0, 7, 8],
    joints: [0],
    arrow: [0],
    modes: ALL,
    low: 'Turn your head left',
    high: 'Turn your head right',
    compute: (p) => {
      const d = dist(p(7), p(8));
      if (d === 0) return 0;
      return ((p(0).x - mid(p(7), p(8)).x) / d) * 100;
    },
  },
  {
    id: 'chinDrop',
    kind: 'ratio',
    points: [0, 7, 8],
    joints: [0],
    arrow: [0],
    modes: ALL,
    low: 'Chin down a little',
    high: 'Chin up a little',
    compute: (p) => {
      const d = dist(p(7), p(8));
      if (d === 0) return 0;
      return ((p(0).y - mid(p(7), p(8)).y) / d) * 100;
    },
  },
];

export const FEATURES: Readonly<Record<FeatureId, FeatureDef>> = Object.fromEntries(
  [...sided('left'), ...sided('right'), ...CENTER].map((d) => [d.id, d]),
) as Record<FeatureId, FeatureDef>;

/** Compute one feature; undefined when any required landmark is unknown. */
export function computeFeature(def: FeatureDef, pts: readonly (Pt | null | undefined)[]): number | undefined {
  for (const i of def.points) if (!pts[i]) return undefined;
  return def.compute((i) => pts[i] as Pt);
}

/** Compute every feature that can be computed from the given points. */
export function computeAll(pts: readonly (Pt | null | undefined)[]): Partial<Record<FeatureId, number>> {
  const out: Partial<Record<FeatureId, number>> = {};
  for (const def of Object.values(FEATURES)) {
    const v = computeFeature(def, pts);
    if (v !== undefined) out[def.id] = v;
  }
  return out;
}

/** Signed difference current − target (wrapped for direction features). */
export function featureDiff(def: FeatureDef, current: number, target: number): number {
  const d = current - target;
  return def.kind === 'dir' ? wrapDeg(d) : d;
}
