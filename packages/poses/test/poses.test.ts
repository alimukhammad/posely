import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import { authorPose, BANNED_WORDS, buildSkeleton, createCoach, ghostToLandmarks, MATCH_OFF, normalizeGhost, type Landmark, type Pose } from '@posely/pose-engine';
import core from '../data/core.json';
import schema from '../schema.json';
import { CORE_SPECS } from '../src/specs';
import { CORE_PACK, POSES, PoseValidationError, validatePack, validatePose } from '../src';

describe('core pose pack', () => {
  it.each(['women', 'men'] as const)('%s set: 30 poses, 3 free (one per shot type), all contexts covered', (set) => {
    const mine = POSES.filter((p) => p.set === set);
    expect(mine).toHaveLength(30);
    const free = mine.filter((p) => p.tier === 'free');
    expect(free).toHaveLength(3);
    expect(new Set(free.map((p) => p.shot))).toEqual(new Set(['full', 'half', 'selfie']));
    expect(new Set(mine.flatMap((p) => p.contexts)).size).toBe(10);
    const count = (shot: string) => mine.filter((p) => p.shot === shot).length;
    expect([count('full'), count('half'), count('selfie')]).toEqual([20, 6, 4]);
  });

  it('every pose belongs to a set (60 in total)', () => {
    expect(POSES).toHaveLength(60);
    expect(POSES.every((p) => p.set === 'women' || p.set === 'men')).toBe(true);
  });

  it('matches the JSON Schema', () => {
    const ajv = new Ajv({ allErrors: true });
    const ok = ajv.validate(schema, core);
    expect(ajv.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
  });

  it('data/core.json is up to date with src/specs.ts (run npm run build:poses)', () => {
    expect(CORE_PACK.poses).toEqual(CORE_SPECS.map(authorPose));
  });

  it('scores 3–12 features per pose (fewer for selfies)', () => {
    for (const p of POSES) {
      const n = Object.keys(p.targets).length;
      expect(n, p.id).toBeGreaterThanOrEqual(3);
      expect(n, p.id).toBeLessThanOrEqual(12);
    }
  });

  it('tips avoid body-shape language', () => {
    for (const p of POSES) for (const t of p.tips) for (const w of BANNED_WORDS) expect(t.toLowerCase()).not.toContain(w);
  });

  it.each(POSES.map((p) => [p.id, p] as const))('%s: its own ghost matches (score ≥ 85)', (_id, pose) => {
    const coach = createCoach({ pose });
    const lms = ghostToLandmarks(pose.ghost);
    let f = coach.update(lms, 0, { width: 1000, height: 1000 });
    for (let i = 1; i < 30; i++) f = coach.update(lms, i * 33, { width: 1000, height: 1000 });
    expect(f.score).toBeGreaterThanOrEqual(85);
    expect(f.matched).toBe(true);
  });

  // Distinctness (code review 2026-11-30): before this test, standing normally
  // scored "Perfect" on 8 poses and 27 same-shot pairs matched each other.
  const SQUARE = { width: 1000, height: 1000 };
  const pointsOf = (pose: Pose) => Object.keys(pose.ghost).map(Number);
  const scoreAfter = (pose: Pose, lms: Landmark[], frames = 45) => {
    const coach = createCoach({ pose });
    let f = coach.update(lms, 0, SQUARE);
    for (let i = 1; i < frames; i++) f = coach.update(lms, i * 33, SQUARE);
    return f;
  };

  it.each(POSES.map((p) => [p.id, p] as const))('%s: standing normally does not count as this pose', (_id, pose) => {
    const neutral = ghostToLandmarks(normalizeGhost(buildSkeleton({}), pointsOf(pose)));
    const f = scoreAfter(pose, neutral);
    expect(f.matched).toBe(false);
    expect(f.score ?? 0).toBeLessThan(MATCH_OFF);
  });

  it('no pose counts as another pose of the same shot type in its set', () => {
    const clashes: string[] = [];
    for (const p of POSES) {
      for (const q of POSES) {
        if (p === q || p.shot !== q.shot || p.set !== q.set) continue;
        const f = scoreAfter(p, ghostToLandmarks(q.ghost));
        if (f.matched || (f.score ?? 0) >= MATCH_OFF) clashes.push(`doing ${q.id} scores ${f.score} on ${p.id}`);
      }
    }
    expect(clashes).toEqual([]);
  });

  it('every pose still matches with realistic tracking noise', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
    const sigma = 0.005; // ±0.5% of the frame per landmark per frame
    for (const pose of POSES) {
      const base = ghostToLandmarks(pose.ghost);
      const coach = createCoach({ pose });
      let f = coach.update(base, 0, SQUARE);
      for (let i = 1; i < 90; i++) {
        f = coach.update(base.map((l) => ({ ...l, x: l.x + gauss() * sigma, y: l.y + gauss() * sigma })), i * 33, SQUARE);
      }
      expect(f.matched, pose.id).toBe(true);
    }
  });
});

describe('validator', () => {
  const good = () => structuredClone(POSES[0]!) as unknown as Record<string, unknown>;

  it('accepts a valid pose and rejects malformed ones', () => {
    expect(validatePose(good()).id).toBe(POSES[0]!.id);
    const cases: [string, (p: Record<string, unknown>) => void][] = [
      ['id', (p) => (p.id = 'Bad ID')],
      ['unknown', (p) => (p.extra = 1)],
      ['version', (p) => (p.version = 0)],
      ['name', (p) => (p.name = '')],
      ['contexts', (p) => (p.contexts = [])],
      ['context', (p) => (p.contexts = ['moon'])],
      ['shot', (p) => (p.shot = 'group')],
      ['difficulty', (p) => (p.difficulty = 4)],
      ['tier', (p) => (p.tier = 'gold')],
      ['facing', (p) => (p.facing = 'back')],
      ['tips', (p) => (p.tips = [''])],
      ['targets', (p) => (p.targets = {})],
      ['feature', (p) => (p.targets = { nose: { deg: 1 } })],
      ['deg', (p) => (p.targets = { leftElbow: { deg: 'x' } })],
      ['w', (p) => (p.targets = { leftElbow: { deg: 1, w: 0 } })],
      ['tol', (p) => (p.targets = { leftElbow: { deg: 1, tol: 90 } })],
      ['ghost', (p) => (p.ghost = {})],
      ['ghostKey', (p) => (p.ghost = { ...(p.ghost as object), 99: [0, 0] })],
      ['ghostVal', (p) => (p.ghost = { ...(p.ghost as object), 0: [2, 0] })],
    ];
    for (const [name, mutate] of cases) {
      const p = good();
      mutate(p);
      expect(() => validatePose(p), name).toThrow(PoseValidationError);
    }
    expect(() => validatePose(null)).toThrow(PoseValidationError);
  });

  it('validates packs', () => {
    expect(() => validatePack(null)).toThrow();
    expect(() => validatePack({ pack: 'X', version: 1, poses: [POSES[0]] })).toThrow();
    expect(() => validatePack({ pack: 'x', version: 'a', poses: [POSES[0]] })).toThrow();
    expect(() => validatePack({ pack: 'x', version: 1, poses: [] })).toThrow();
    expect(() => validatePack({ pack: 'x', version: 1, poses: [POSES[0], POSES[0]] })).toThrow(/duplicate/);
  });
});
