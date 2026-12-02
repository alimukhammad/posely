import type { FeatureResult, JointState, Pose, Pt } from '@posely/pose-engine';
import { POSES } from '@posely/poses';
import { describe, expect, it } from 'vitest';
import { nodeStates, placeGuide, RIG_BONES, RIG_NODES, rigPoints, visibleNodes } from './rig';

const at = (pts: Record<number, Pt>) => (i: number) => pts[i] ?? null;
const BODY: Record<number, Pt> = {
  0: { x: 100, y: 40 },
  7: { x: 110, y: 35 },
  8: { x: 90, y: 35 },
  11: { x: 120, y: 80 },
  12: { x: 80, y: 80 },
  13: { x: 125, y: 120 },
  14: { x: 75, y: 120 },
  15: { x: 128, y: 160 },
  16: { x: 72, y: 160 },
  23: { x: 110, y: 170 },
  24: { x: 90, y: 170 },
  25: { x: 112, y: 230 },
  26: { x: 88, y: 230 },
  27: { x: 113, y: 290 },
  28: { x: 87, y: 290 },
};

describe('rig (body-diagram skeleton)', () => {
  it('adds a neck, a pelvis and a forehead dot to the main joints', () => {
    const r = rigPoints(at(BODY));
    expect(r.neck).toEqual({ x: 100, y: 80 });
    expect(r.pelvis).toEqual({ x: 100, y: 170 });
    // Forehead sits above the nose and the ears.
    expect(r.head!.x).toBeCloseTo(100);
    expect(r.head!.y).toBeLessThan(BODY[7]!.y);
    expect(Object.keys(r)).toHaveLength(RIG_NODES.length);
  });

  it('every bone joins two rig nodes, with a spine from neck to pelvis', () => {
    for (const [a, b] of RIG_BONES) {
      expect(RIG_NODES).toContain(a);
      expect(RIG_NODES).toContain(b);
    }
    expect(RIG_BONES).toContainEqual(['neck', 'pelvis']);
  });

  it('skips nodes whose landmarks are missing, and falls back for the head', () => {
    const r = rigPoints(at({ 0: { x: 5, y: 5 }, 11: { x: 1, y: 1 } }));
    expect(r.neck).toBeUndefined();
    expect(r.pelvis).toBeUndefined();
    expect(r.head).toEqual({ x: 5, y: 5 });
    expect(rigPoints(at({ 7: { x: 0, y: 0 }, 8: { x: 10, y: 0 } })).head).toEqual({ x: 5, y: 0 });
  });

  it('hides the legs for half body, and the hips too for selfies', () => {
    expect(visibleNodes('full').size).toBe(RIG_NODES.length);
    expect(visibleNodes('half').has(25)).toBe(false);
    expect(visibleNodes('half').has('pelvis')).toBe(true);
    expect(visibleNodes('selfie').has('pelvis')).toBe(false);
    expect(visibleNodes('selfie').has(13)).toBe(true);
  });

  it('colours joint dots from the engine and centre dots from their features', () => {
    const joints = new Array<JointState>(33).fill('neutral');
    joints[13] = 'off';
    joints[25] = 'good';
    const feat = (id: FeatureResult['id'], state: JointState) => ({ id, state }) as FeatureResult;
    const st = nodeStates({ joints, features: [feat('shoulderTilt', 'close'), feat('torsoLean', 'off'), feat('headTilt', 'good')] });
    expect(st[13]).toBe('off');
    expect(st[25]).toBe('good');
    expect(st[27]).toBe('neutral'); // not checked by this pose: stays blue
    expect(st.neck).toBe('off'); // worst of shoulder tilt and lean
    expect(st.pelvis).toBe('off');
    expect(st.head).toBe('good');
    expect(nodeStates({ joints, features: [] }).head).toBe('neutral');
  });

  it('places the target pose inside the visible area, below the banner, for every pose', () => {
    const rect = { x: 280, y: 0, w: 720, h: 720 };
    for (const pose of POSES as Pose[]) {
      const g = placeGuide(pose.ghost, pose.shot, rect);
      const show = visibleNodes(pose.shot);
      const pts = RIG_NODES.filter((n) => show.has(n) && g[n]).map((n) => g[n] as Pt);
      expect(pts.length, pose.id).toBeGreaterThanOrEqual(pose.shot === 'selfie' ? 4 : 10);
      for (const p of pts) {
        expect(p.x, pose.id).toBeGreaterThanOrEqual(rect.x);
        expect(p.x, pose.id).toBeLessThanOrEqual(rect.x + rect.w);
        // Below the top bar and banner, above the bottom bar.
        expect(p.y, pose.id).toBeGreaterThanOrEqual(rect.y + rect.h * 0.2);
        expect(p.y, pose.id).toBeLessThanOrEqual(rect.y + rect.h * 0.86);
      }
    }
    // Portrait phone: kept clear of the cue banner at the bottom.
    const phone = { x: 0, y: 0, w: 720, h: 1280 };
    for (const pose of POSES as Pose[]) {
      const g = placeGuide(pose.ghost, pose.shot, phone);
      for (const p of Object.values(g)) expect(p.y, pose.id).toBeLessThanOrEqual(phone.h * 0.8);
    }
    expect(placeGuide({}, 'full', rect)).toEqual({});
  });
});
