import { describe, expect, it } from 'vitest';
import { buildSkeleton, computeAll, computeFeature, featureDiff, FEATURES, ghostToPoints, normalizeGhost } from '../src';

const pts = (params = {}) => ghostToPoints(normalizeGhost(buildSkeleton(params)));

describe('features', () => {
  it('a neutral stand has near-straight elbows, level shoulders and no lean', () => {
    const f = computeAll(pts());
    expect(f.leftElbow).toBeGreaterThan(170);
    expect(f.shoulderTilt).toBeCloseTo(0, 5);
    expect(f.torsoLean).toBeCloseTo(0, 5);
    expect(f.legRatio).toBeCloseTo(90, 0);
    expect(f.headTurn).toBeCloseTo(0, 5);
    expect(f.chinDrop).toBeCloseTo(25, 0);
  });

  it('recovers skeleton parameters', () => {
    const f = computeAll(
      pts({ shoulderTilt: 8, headTilt: -6, lean: 10, leftForearm: 120, rightThigh: 30, headTurn: 20, chinDrop: 40 }),
    );
    expect(f.shoulderTilt).toBeCloseTo(8, 1);
    expect(f.headTilt).toBeCloseTo(-6, 1);
    expect(f.torsoLean).toBeCloseTo(10, 1);
    expect(f.leftForearm).toBeCloseTo(120, 1);
    expect(f.rightThigh).toBeCloseTo(30, 1);
    expect(f.headTurn).toBeCloseTo(20, 0);
    expect(f.chinDrop).toBeCloseTo(40, 0);
  });

  it('sitting (foreshortened thighs) lowers the leg ratio', () => {
    expect(computeAll(pts({ leftThighScale: 0.45, rightThighScale: 0.45 })).legRatio).toBeLessThan(50);
  });

  it('raising an arm increases the shoulder angle', () => {
    const down = computeAll(pts()).leftShoulder ?? 0;
    const up = computeAll(pts({ leftUpperArm: 90 })).leftShoulder ?? 0;
    expect(up - down).toBeGreaterThan(70);
  });

  it('a raised hand and a hand on the hip have different forearm directions', () => {
    const raised = computeAll(pts({ leftUpperArm: 100, leftForearm: 170 })).leftForearm ?? 0;
    const onHip = computeAll(pts({ leftUpperArm: 45, leftForearm: -55 })).leftForearm ?? 0;
    expect(Math.abs(featureDiff(FEATURES.leftForearm, raised, onHip))).toBeGreaterThan(90);
  });

  it('returns undefined when a required landmark is unknown', () => {
    const p = pts();
    p[15] = null;
    expect(computeFeature(FEATURES.leftElbow, p)).toBeUndefined();
    expect(computeAll(p).leftElbow).toBeUndefined();
  });

  it('degenerate geometry does not produce NaN', () => {
    const p = pts();
    p[7] = { x: 0.5, y: 0.5 };
    p[8] = { x: 0.5, y: 0.5 };
    p[11] = { x: 0.5, y: 0.5 };
    p[12] = { x: 0.5, y: 0.5 };
    p[23] = { x: 0.5, y: 0.5 };
    p[24] = { x: 0.5, y: 0.5 };
    expect(FEATURES.headTurn.compute((i) => p[i]!)).toBe(0);
    expect(FEATURES.chinDrop.compute((i) => p[i]!)).toBe(0);
    expect(FEATURES.legRatio.compute((i) => p[i]!)).toBe(0);
  });

  it('wraps direction differences but not angle differences', () => {
    expect(featureDiff(FEATURES.leftForearm, 175, -175)).toBe(-10);
    expect(featureDiff(FEATURES.leftElbow, 175, 5)).toBe(170);
  });

  it('torso lean is signed: leaning the other way is a different value', () => {
    const left = computeAll(pts({ lean: 8 })).torsoLean ?? 0;
    const right = computeAll(pts({ lean: -8 })).torsoLean ?? 0;
    expect(left).toBeCloseTo(8, 1);
    expect(right).toBeCloseTo(-8, 1);
  });
});
