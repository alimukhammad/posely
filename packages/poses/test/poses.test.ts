import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import { authorPose, BANNED_WORDS, createCoach, ghostToLandmarks } from '@posely/pose-engine';
import core from '../data/core.json';
import schema from '../schema.json';
import { CORE_SPECS } from '../src/specs';
import { CORE_PACK, POSES, PoseValidationError, validatePack, validatePose } from '../src';

describe('core pose pack', () => {
  it('has 30 poses, 3 free (one per shot type), all contexts covered', () => {
    expect(POSES).toHaveLength(30);
    const free = POSES.filter((p) => p.tier === 'free');
    expect(free).toHaveLength(3);
    expect(new Set(free.map((p) => p.shot))).toEqual(new Set(['full', 'half', 'selfie']));
    const contexts = new Set(POSES.flatMap((p) => p.contexts));
    expect(contexts.size).toBe(10);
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

  it('poses differ enough to be told apart', () => {
    const full = POSES.filter((p) => p.shot === 'full');
    const a = full[0]!;
    const b = full.find((p) => p.id === 'beach-arms-up')!;
    const coach = createCoach({ pose: b });
    let f = coach.update(ghostToLandmarks(a.ghost), 0, { width: 1000, height: 1000 });
    for (let i = 1; i < 30; i++) f = coach.update(ghostToLandmarks(a.ghost), i * 33, { width: 1000, height: 1000 });
    expect(f.score).toBeLessThan(60);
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
