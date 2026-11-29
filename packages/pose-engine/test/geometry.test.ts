import { describe, expect, it } from 'vitest';
import { angleAt, clamp, dist, limbDir, mid, tilt, wrapDeg } from '../src';

describe('geometry', () => {
  it('angleAt gives interior angles', () => {
    expect(angleAt({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 })).toBeCloseTo(180);
    expect(angleAt({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 })).toBeCloseTo(90);
    expect(angleAt({ x: 1, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 })).toBe(0);
  });

  it('limbDir is 0 down, 90 outward, 180 up, −90 inward per side', () => {
    const o = { x: 0, y: 0 };
    expect(limbDir(o, { x: 0, y: 1 }, 'left')).toBeCloseTo(0);
    expect(limbDir(o, { x: 1, y: 0 }, 'left')).toBeCloseTo(90);
    expect(limbDir(o, { x: -1, y: 0 }, 'right')).toBeCloseTo(90);
    expect(limbDir(o, { x: -1, y: 0 }, 'left')).toBeCloseTo(-90);
    expect(Math.abs(limbDir(o, { x: 0, y: -1 }, 'left'))).toBeCloseTo(180);
  });

  it('tilt is positive when the left side is lower and ignores facing direction', () => {
    expect(tilt({ x: 1, y: 0.1 }, { x: 0, y: 0 })).toBeGreaterThan(0);
    expect(tilt({ x: 0, y: 0.1 }, { x: 1, y: 0 })).toBeCloseTo(tilt({ x: 1, y: 0.1 }, { x: 0, y: 0 }));
    expect(tilt({ x: 1, y: 0 }, { x: 0, y: 0 })).toBeCloseTo(0);
  });

  it('wrapDeg folds into (−180, 180]', () => {
    expect(wrapDeg(190)).toBe(-170);
    expect(wrapDeg(-190)).toBe(170);
    expect(wrapDeg(-180)).toBe(180);
    expect(wrapDeg(360)).toBe(0);
  });

  it('helpers', () => {
    expect(dist({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
    expect(mid({ x: 0, y: 0 }, { x: 2, y: 4 })).toEqual({ x: 1, y: 2 });
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
  });
});
