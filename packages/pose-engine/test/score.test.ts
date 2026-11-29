import { describe, expect, it } from 'vitest';
import { classify, effectiveTol, featureScore, ScoreTracker, weightedScore } from '../src';

describe('scoring', () => {
  it('featureScore is 1 inside tolerance, 0 at a full miss, linear between', () => {
    expect(featureScore(0, 12)).toBe(1);
    expect(featureScore(12, 12)).toBe(1);
    expect(featureScore(45, 12)).toBe(0);
    expect(featureScore(90, 12)).toBe(0);
    expect(featureScore(28.5, 12)).toBeCloseTo(0.5);
  });

  it('classify uses tol and 25°', () => {
    expect(classify(10, 12)).toBe('good');
    expect(classify(20, 12)).toBe('close');
    expect(classify(30, 12)).toBe('off');
    expect(classify(28, 30)).toBe('good');
  });

  it('effectiveTol widens for three-quarter and side poses', () => {
    expect(effectiveTol({ deg: 0 })).toBe(12);
    expect(effectiveTol({ deg: 0, tol: 6 })).toBe(6);
    expect(effectiveTol({ deg: 0 }, 'three-quarter')).toBe(17);
    expect(effectiveTol({ deg: 0 }, 'side')).toBe(20);
    expect(effectiveTol({ deg: 0, tol: 40 }, 'side')).toBe(44);
  });

  it('weightedScore', () => {
    expect(weightedScore([])).toBeNull();
    expect(weightedScore([{ w: 1, s: 1 }, { w: 3, s: 0 }])).toBe(25);
  });

  it('tracker applies EMA, hysteresis and the 1 s hold', () => {
    const t = new ScoreTracker();
    expect(t.update(null, 0).score).toBeNull();
    expect(t.update(50, 0).score).toBe(50);
    let st = t.update(100, 33);
    expect(st.score).toBe(63); // 50 + 0.25·50
    let matchedAt = -1;
    let holdAt = -1;
    for (let i = 2; i < 80; i++) {
      st = t.update(100, i * 33);
      if (st.events.includes('matched')) matchedAt = i * 33;
      if (st.events.includes('hold')) holdAt = i * 33;
    }
    expect(matchedAt).toBeGreaterThan(0);
    expect(holdAt - matchedAt).toBeGreaterThanOrEqual(1000);
    // Drops to 80: still matched (hysteresis), below 78: unmatched.
    for (let i = 0; i < 40; i++) st = t.update(80, 4000 + i * 33);
    expect(st.matched).toBe(true);
    let un = false;
    for (let i = 0; i < 40; i++) {
      st = t.update(60, 6000 + i * 33);
      if (st.events.includes('unmatched')) un = true;
    }
    expect(un).toBe(true);
    expect(st.matched).toBe(false);
    t.reset();
    expect(t.update(null, 0).score).toBeNull();
  });
});
