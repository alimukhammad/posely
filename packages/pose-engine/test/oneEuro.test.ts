import { describe, expect, it } from 'vitest';
import { OneEuroFilter, PointFilter } from '../src';

describe('OneEuroFilter', () => {
  it('passes the first value through and reduces jitter on a still signal', () => {
    const f = new OneEuroFilter(1, 0.01);
    expect(f.filter(100, 0)).toBe(100);
    let maxDev = 0;
    for (let i = 1; i < 60; i++) {
      const noisy = 100 + (i % 2 === 0 ? 5 : -5);
      maxDev = Math.max(maxDev, Math.abs(f.filter(noisy, i / 30) - 100));
    }
    expect(maxDev).toBeLessThan(5);
  });

  it('follows fast motion with little lag (beta raises the cutoff)', () => {
    const f = new OneEuroFilter(1, 0.01);
    let out = 0;
    for (let i = 0; i <= 30; i++) out = f.filter(i * 20, i / 30); // 600 px/s
    expect(600 - out).toBeLessThan(60);
  });

  it('handles non-increasing timestamps and reset', () => {
    const f = new OneEuroFilter();
    f.filter(1, 1);
    expect(Number.isFinite(f.filter(2, 1))).toBe(true);
    f.reset();
    expect(f.filter(50, 0)).toBe(50);
  });

  it('PointFilter filters x and y', () => {
    const p = new PointFilter();
    expect(p.filter(1, 2, 0)).toEqual({ x: 1, y: 2 });
    p.reset();
    expect(p.filter(3, 4, 0)).toEqual({ x: 3, y: 4 });
  });
});
