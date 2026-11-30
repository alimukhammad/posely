import { CuePicker, HOLD_IT, PRAISE_PERFECT, praiseFor, type Cue, type PostureCandidate } from './cues';
import { computeFeature, featureDiff, featureMiss, FEATURES, type FeatureDef } from './features';
import { FramingTracker, type Framing } from './framing';
import { alignGhost } from './ghost';
import { dist } from './geometry';
import { BONES, LANDMARK_COUNT, BODY_POINTS, toPixels } from './landmarks';
import { PointFilter } from './oneEuro';
import { classify, effectiveTol, featureScore, ScoreTracker, weightedScore, type ScoreEvent } from './score';
import type { FeatureId, FrameSize, JointState, Landmark, Pose, Pt, ShotMode } from './types';

export interface FeatureResult {
  id: FeatureId;
  target: number;
  current: number | null;
  /** Signed current − target, null when gated. */
  diff: number | null;
  tol: number;
  w: number;
  s: number | null;
  state: JointState;
}

export interface CoachFrame {
  present: boolean;
  /** Smoothed pixel points (raw camera space); null = unknown. */
  points: (Pt | null)[];
  score: number | null;
  matched: boolean;
  events: ScoreEvent[];
  joints: JointState[];
  limbs: JointState[];
  features: FeatureResult[];
  /** The one cue to show (framing beats posture). */
  cue: Cue | null;
  /** "Nearly there" / "Perfect — hold it". */
  praise: string | null;
  /** Text to speak for the hold event, if any. */
  holdCue: string | null;
  framing: Framing;
  ghost: (Pt | null)[] | null;
  arrow: { from: Pt; to: Pt } | null;
}

export interface Coach {
  update(landmarks: readonly Landmark[] | null, tMs: number, frame: FrameSize): CoachFrame;
  setMode(mode: ShotMode): void;
  setPose(pose: Pose): void;
  readonly mode: ShotMode;
  readonly pose: Pose;
  reset(): void;
}

const RANK: Record<JointState, number> = { neutral: 0, good: 1, close: 2, off: 3, unknown: -1 };
const worse = (a: JointState, b: JointState): JointState => (RANK[b] > RANK[a] ? b : a);

/** Minimum share of the pose's weight that must be visible to update the score. */
const MIN_VISIBLE_WEIGHT = 0.5;

export function scoredFeatures(pose: Pose, mode: ShotMode): FeatureDef[] {
  return (Object.keys(pose.targets) as FeatureId[])
    .map((id) => FEATURES[id])
    .filter((d): d is FeatureDef => !!d && d.modes.includes(mode));
}

export function createCoach(opts: { pose: Pose; mode?: ShotMode }): Coach {
  let pose = opts.pose;
  let mode: ShotMode = opts.mode ?? opts.pose.shot;
  const filters = Array.from({ length: LANDMARK_COUNT }, () => new PointFilter(1.0, 0.01));
  const tracker = new ScoreTracker();
  const picker = new CuePicker();
  const framingTracker = new FramingTracker();
  let lastFrame: CoachFrame | null = null;

  function reset(): void {
    filters.forEach((f) => f.reset());
    tracker.reset();
    picker.reset();
    framingTracker.reset();
    lastFrame = null;
  }

  function update(landmarks: readonly Landmark[] | null, tMs: number, frame: FrameSize): CoachFrame {
    const present = !!landmarks && landmarks.length >= 29;
    const framing = framingTracker.update(present ? landmarks : null, mode, tMs);

    if (!present) {
      filters.forEach((f) => f.reset());
      picker.reset();
      const f: CoachFrame = {
        present: false,
        points: new Array(LANDMARK_COUNT).fill(null),
        score: lastFrame?.score ?? null,
        matched: false,
        events: [],
        joints: new Array(LANDMARK_COUNT).fill('unknown'),
        limbs: BONES.map(() => 'unknown' as JointState),
        features: [],
        cue: framing.text ? { key: `framing:${framing.kind}`, text: framing.text, kind: 'framing' } : null,
        praise: null,
        holdCue: null,
        framing,
        ghost: null,
        arrow: null,
      };
      return f;
    }

    // 1–3. Gate and smooth in pixel space.
    const raw = toPixels(landmarks, frame);
    const tSec = tMs / 1000;
    const points: (Pt | null)[] = raw.map((p, i) => {
      const f = filters[i] as PointFilter;
      if (!p) {
        f.reset();
        return null;
      }
      return f.filter(p.x, p.y, tSec);
    });

    // 4–6. Features, score, joint states.
    const defs = scoredFeatures(pose, mode);
    const results: FeatureResult[] = [];
    const scored: { w: number; s: number }[] = [];
    const cands: PostureCandidate[] = [];
    let totalW = 0;
    let visibleW = 0;
    for (const def of defs) {
      const t = pose.targets[def.id];
      if (!t) continue;
      const w = t.w ?? 1;
      const miss = featureMiss(def);
      const tol = effectiveTol(t, pose.facing, miss);
      totalW += w;
      const cur = computeFeature(def, points);
      if (cur === undefined) {
        results.push({ id: def.id, target: t.deg, current: null, diff: null, tol, w, s: null, state: 'unknown' });
        continue;
      }
      visibleW += w;
      const diff = featureDiff(def, cur, t.deg);
      const err = Math.abs(diff);
      const s = featureScore(err, tol, miss);
      scored.push({ w, s });
      results.push({ id: def.id, target: t.deg, current: cur, diff, tol, w, s, state: classify(err, tol, miss) });
      if (err > tol) {
        const cand: PostureCandidate = { id: def.id, direction: diff < 0 ? 'low' : 'high', miss: w * (1 - s) };
        if (def.cue) Object.assign(cand, def.cue(cur, t.deg));
        cands.push(cand);
      }
    }
    const rawScore = totalW > 0 && visibleW / totalW >= MIN_VISIBLE_WEIGHT ? weightedScore(scored) : null;
    const { score, matched, events } = tracker.update(rawScore, tMs);

    const joints: JointState[] = new Array(LANDMARK_COUNT).fill('unknown');
    for (const i of BODY_POINTS) joints[i] = points[i] ? 'neutral' : 'unknown';
    for (const r of results) {
      for (const j of FEATURES[r.id].joints) {
        if (!points[j]) continue;
        if (r.state === 'unknown') continue;
        joints[j] = worse(joints[j] as JointState, r.state);
      }
    }
    const limbs: JointState[] = BONES.map(([a, b]) => {
      if (!points[a] || !points[b]) return 'unknown';
      return worse(joints[a] as JointState, joints[b] as JointState);
    });

    // 9. Ghost.
    const ghost = alignGhost(pose.ghost, points, mode);

    // 7, 10. One cue: framing beats posture; matched shows praise.
    let cue: Cue | null;
    const postureCueNow = picker.pick(framing.text ? [] : cands, tMs);
    if (framing.text) cue = { key: `framing:${framing.kind}`, text: framing.text, kind: 'framing' };
    else if (matched) cue = { key: 'praise:perfect', text: PRAISE_PERFECT, kind: 'praise' };
    else cue = postureCueNow;

    let arrow: CoachFrame['arrow'] = null;
    if (cue?.kind === 'posture' && cue.featureId && ghost) {
      let best = 0;
      for (const i of FEATURES[cue.featureId].arrow) {
        const from = points[i];
        const to = ghost[i];
        if (!from || !to) continue;
        const d = dist(from, to);
        if (d > best) {
          best = d;
          arrow = { from, to };
        }
      }
      if (best < 0.02 * frame.width) arrow = null;
    }

    const out: CoachFrame = {
      present: true,
      points,
      score,
      matched,
      events,
      joints,
      limbs,
      features: results,
      cue,
      praise: framing.text ? null : praiseFor(score, matched),
      holdCue: events.includes('hold') ? HOLD_IT : null,
      framing,
      ghost,
      arrow,
    };
    lastFrame = out;
    return out;
  }

  return {
    update,
    reset,
    setMode(m: ShotMode) {
      if (m !== mode) {
        mode = m;
        tracker.reset();
        picker.reset();
      }
    },
    setPose(p: Pose) {
      pose = p;
      tracker.reset();
      picker.reset();
    },
    get mode() {
      return mode;
    },
    get pose() {
      return pose;
    },
  };
}
