import { describe, expect, it } from 'vitest';
import { authorPose, createCoach, ghostToLandmarks, scoredFeatures, type CoachFrame } from '../src';
import { landmarksFor, run, SQUARE, standingPose } from './helpers';

describe('coach engine', () => {
  it('matching the ghost exactly scores 100, matches, and fires hold after 1 s', () => {
    const pose = standingPose();
    const coach = createCoach({ pose });
    const lms = ghostToLandmarks(pose.ghost);
    const events: string[] = [];
    let holdCue: string | null = null;
    const f = run(60, (t) => {
      const fr = coach.update(lms, t, SQUARE);
      events.push(...fr.events);
      holdCue = fr.holdCue ?? holdCue;
      return fr;
    });
    expect(f.score).toBe(100);
    expect(f.matched).toBe(true);
    expect(f.cue?.text).toBe('Perfect — hold it');
    expect(f.praise).toBe('Perfect — hold it');
    expect(events).toContain('matched');
    expect(events).toContain('hold');
    expect(holdCue).toBe('Hold it');
    expect(f.joints[13]).toBe('good');
    expect(f.ghost).not.toBeNull();
    expect(f.arrow).toBeNull();
  });

  it('a different pose gives a low score, red joints and one corrective cue with an arrow', () => {
    const pose = standingPose();
    const coach = createCoach({ pose });
    const lms = landmarksFor({ headTilt: 5 }); // left arm hanging instead of hand on hip
    const f = run(40, (t) => coach.update(lms, t, SQUARE));
    expect(f.score).toBeLessThan(85);
    expect(f.matched).toBe(false);
    expect(f.cue?.kind).toBe('posture');
    expect(f.cue?.featureId).toBe('leftElbow');
    expect(f.cue?.text).toBe('Bend your left arm more');
    expect(f.joints[13]).toBe('off');
    expect(f.limbs.some((s) => s === 'off')).toBe(true);
    expect(f.arrow).not.toBeNull();
    expect(f.joints[0]).toBe('neutral');
  });

  it('framing cues override posture cues', () => {
    const pose = standingPose();
    const coach = createCoach({ pose });
    const lms = landmarksFor({}).map((p, i) => (i === 27 || i === 28 ? { ...p, y: 1.3 } : p));
    const f = coach.update(lms, 0, SQUARE);
    expect(f.cue?.kind).toBe('framing');
    expect(f.cue?.text).toBe('Step back so your feet are visible');
    expect(f.praise).toBeNull();
  });

  it('nobody in frame: skeleton hidden, score frozen, then "Step into the frame"', () => {
    const pose = standingPose();
    const coach = createCoach({ pose });
    const lms = ghostToLandmarks(pose.ghost);
    const before = run(10, (t) => coach.update(lms, t, SQUARE));
    let f: CoachFrame = coach.update(null, 400, SQUARE);
    expect(f.present).toBe(false);
    expect(f.score).toBe(before.score);
    expect(f.cue).toBeNull();
    f = coach.update(null, 2500, SQUARE);
    expect(f.cue?.text).toBe('Step into the frame');
    expect(f.points.every((p) => p === null)).toBe(true);
  });

  it('gated landmarks are unknown (grey), not red, and freeze the score when most weight is hidden', () => {
    const pose = standingPose();
    const coach = createCoach({ pose });
    const lms = ghostToLandmarks(pose.ghost);
    run(10, (t) => coach.update(lms, t, SQUARE));
    const hidden = lms.map((p, i) => ([13, 14, 15, 16, 7, 8].includes(i) ? { ...p, visibility: 0.2 } : p));
    const f = coach.update(hidden, 400, SQUARE);
    expect(f.joints[13]).toBe('unknown');
    expect(f.features.find((r) => r.id === 'leftElbow')?.state).toBe('unknown');
    expect(f.score).toBe(100);
  });

  it('half mode ignores leg features; setMode and setPose reset tracking', () => {
    const pose = standingPose();
    const coach = createCoach({ pose, mode: 'half' });
    expect(scoredFeatures(pose, 'half').some((d) => d.id === 'legRatio')).toBe(false);
    expect(scoredFeatures(pose, 'full').some((d) => d.id === 'legRatio')).toBe(true);
    expect(coach.mode).toBe('half');
    coach.setMode('full');
    coach.setMode('full');
    expect(coach.mode).toBe('full');
    const other = authorPose({
      id: 'x', name: 'x', contexts: ['selfie'], shot: 'selfie', difficulty: 1, tier: 'free', tips: [],
      skeleton: { headTilt: 10 }, score: { headTilt: {} },
    });
    coach.setPose(other);
    expect(coach.pose.id).toBe('x');
    coach.reset();
  });

  it('runs a frame in well under 5 ms', () => {
    const pose = standingPose();
    const coach = createCoach({ pose });
    const lms = landmarksFor({ lean: 5 });
    const start = Date.now();
    run(300, (t) => coach.update(lms, t, { width: 1280, height: 720 }));
    expect((Date.now() - start) / 300).toBeLessThan(5);
  });

  it('authorPose rejects features the ghost cannot compute', () => {
    expect(() =>
      authorPose({
        id: 'bad', name: 'bad', contexts: ['selfie'], shot: 'selfie', difficulty: 1, tier: 'free', tips: [],
        skeleton: {}, score: { leftKnee: {} },
      }),
    ).toThrow(/leftKnee/);
  });

  it('three-quarter facing widens tolerance', () => {
    const pose = { ...standingPose(), facing: 'three-quarter' as const };
    const coach = createCoach({ pose });
    const f = coach.update(ghostToLandmarks(pose.ghost), 0, SQUARE);
    expect(f.features[0]?.tol).toBe(17);
  });
});
