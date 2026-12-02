import type { CoachFrame, FeatureId, JointState, Pose, Pt, ShotMode } from '@posely/pose-engine';

/**
 * The on-screen skeleton, drawn like a body diagram: a head dot, a neck at the
 * middle of the shoulders, a spine line down to the pelvis, and dots at the
 * main joints. Fingers, eyes and ears are left out.
 */
export type RigNode = 'head' | 'neck' | 'pelvis' | 11 | 12 | 13 | 14 | 15 | 16 | 23 | 24 | 25 | 26 | 27 | 28;

export const RIG_NODES: readonly RigNode[] = ['head', 'neck', 'pelvis', 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

export const RIG_BONES: readonly (readonly [RigNode, RigNode])[] = [
  ['head', 'neck'],
  ['neck', 11],
  ['neck', 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  ['neck', 'pelvis'],
  ['pelvis', 23],
  ['pelvis', 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

/** Bones colour: the skeleton is blue; only the dots change colour. */
export const RIG_BLUE = '#4C6EF5';

const HIDDEN: Record<ShotMode, ReadonlySet<RigNode>> = {
  full: new Set(),
  half: new Set<RigNode>([25, 26, 27, 28]),
  selfie: new Set<RigNode>([23, 24, 25, 26, 27, 28, 'pelvis']),
};

/** Nodes shown for a shot type (no legs for half body, nothing below the shoulders' bones for selfies). */
export function visibleNodes(mode: ShotMode): Set<RigNode> {
  return new Set(RIG_NODES.filter((n) => !HIDDEN[mode].has(n)));
}

export type RigPoints = Partial<Record<RigNode, Pt>>;

const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Builds the rig from landmark points (index → point, or null when not visible). */
export function rigPoints(get: (i: number) => Pt | null | undefined): RigPoints {
  const r: RigPoints = {};
  for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28] as const) {
    const p = get(i);
    if (p) r[i] = p;
  }
  const ls = get(11);
  const rs = get(12);
  if (ls && rs) r.neck = mid(ls, rs);
  const lh = get(23);
  const rh = get(24);
  if (lh && rh) r.pelvis = mid(lh, rh);
  const nose = get(0);
  const le = get(7);
  const re = get(8);
  if (nose && le && re) {
    // Forehead: halfway between the nose and the ears, nudged up by a quarter of the ear span.
    const ears = mid(le, re);
    const span = Math.hypot(le.x - re.x, le.y - re.y);
    r.head = { x: (ears.x + nose.x) / 2, y: (ears.y + nose.y) / 2 - span * 0.25 };
  } else if (nose) {
    r.head = nose;
  } else if (le && re) {
    r.head = mid(le, re);
  }
  return r;
}

/** Features that colour the three centre dots, which have no landmark of their own. */
export const CENTER_FEATURES: Record<'head' | 'neck' | 'pelvis', readonly FeatureId[]> = {
  head: ['headTilt', 'headTurn', 'chinDrop'],
  neck: ['shoulderTilt', 'torsoLean'],
  pelvis: ['hipTilt', 'torsoLean', 'legRatio'],
};

const RANK: Record<JointState, number> = { off: 4, close: 3, unknown: 2, good: 1, neutral: 0 };
const worse = (a: JointState, b: JointState): JointState => (RANK[b] > RANK[a] ? b : a);

/**
 * Status of every dot: green (good), yellow (close), red (off), grey (not
 * visible enough to judge) or neutral (the pose does not check it; drawn blue).
 */
export function nodeStates(f: Pick<CoachFrame, 'joints' | 'features'>): Record<RigNode, JointState> {
  const out = {} as Record<RigNode, JointState>;
  for (const n of RIG_NODES) {
    if (typeof n === 'number') {
      out[n] = f.joints[n] ?? 'neutral';
      continue;
    }
    let st: JointState = 'neutral';
    for (const r of f.features) if (CENTER_FEATURES[n].includes(r.id)) st = worse(st, r.state);
    out[n] = st;
  }
  return out;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Places a pose's target skeleton in the visible part of the frame, for
 * before anyone is in view: centred between the on-screen controls, filling
 * 56% of the height (full body) or half of it (half body, selfie).
 */
export function placeGuide(ghost: Pose['ghost'], mode: ShotMode, rect: Rect): RigPoints {
  const r = rigPoints((i) => {
    const g = ghost[String(i)];
    return g ? { x: g[0], y: g[1] } : null;
  });
  const show = visibleNodes(mode);
  const pts = RIG_NODES.filter((n) => show.has(n) && r[n]).map((n) => r[n] as Pt);
  if (!pts.length) return {};
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const bw = Math.max(Math.max(...xs) - Math.min(...xs), 0.2);
  const bh = Math.max(Math.max(...ys) - Math.min(...ys), 0.2);
  // Clear of the top bar, the cue banner (top on wide screens, bottom on phones) and the bottom bar.
  const k = Math.min(((mode === 'full' ? 0.56 : 0.5) * rect.h) / bh, (0.8 * rect.w) / bw);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const tx = rect.x + rect.w / 2;
  const ty = rect.y + rect.h * (rect.w >= rect.h ? 0.53 : 0.48);
  const out: RigPoints = {};
  for (const n of RIG_NODES) {
    const p = r[n];
    if (p) out[n] = { x: tx + (p.x - cx) * k, y: ty + (p.y - cy) * k };
  }
  return out;
}
