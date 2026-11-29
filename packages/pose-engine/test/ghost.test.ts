import { describe, expect, it } from 'vitest';
import { alignGhost, buildSkeleton, ghostToPoints, mirrorPoints, normalizeGhost } from '../src';

describe('ghost alignment', () => {
  const ghost = normalizeGhost(buildSkeleton({ leftUpperArm: 90 }));

  it('anchors mid-hip on the user and scales by torso length', () => {
    // User: same pose, twice as big and shifted.
    const user = ghostToPoints(ghost).map((p) => (p ? { x: p.x * 2 + 100, y: p.y * 2 + 50 } : null));
    const out = alignGhost(ghost, user, 'full')!;
    for (const i of [11, 15, 23, 27]) {
      expect(out[i]!.x).toBeCloseTo(user[i]!.x, 6);
      expect(out[i]!.y).toBeCloseTo(user[i]!.y, 6);
    }
  });

  it('anchors mid-shoulder in half and selfie modes and falls back to shoulder width', () => {
    const user = ghostToPoints(ghost).map((p, i) => (p && i < 23 ? { x: p.x * 3, y: p.y * 3 } : null));
    const half = alignGhost(ghost, user, 'half')!;
    expect(half[11]!.x).toBeCloseTo(user[11]!.x, 6);
    expect(half[13]!.y).toBeCloseTo(user[13]!.y, 6);
    const selfie = alignGhost(ghost, user, 'selfie')!;
    expect(selfie[0]!.x).toBeCloseTo(user[0]!.x, 6);
  });

  it('returns null when it cannot be placed', () => {
    expect(alignGhost(ghost, new Array(33).fill(null), 'full')).toBeNull();
    const onlyMid = new Array(33).fill(null);
    onlyMid[11] = { x: 1, y: 1 };
    onlyMid[12] = { x: 1, y: 1 };
    expect(alignGhost(ghost, onlyMid, 'selfie')).toBeNull();
  });

  it('mirrors for the front camera', () => {
    expect(mirrorPoints([{ x: 10, y: 5 }, null], 100)).toEqual([{ x: 90, y: 5 }, null]);
  });
});
