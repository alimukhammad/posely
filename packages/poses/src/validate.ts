import { CONTEXTS, FEATURE_IDS, type Pose } from '@posely/pose-engine';

/**
 * Small runtime validator mirroring schema.json. Hand-written (no Ajv at
 * runtime) because Ajv compiles with `new Function`, which the CSP blocks.
 */
export interface PosePack {
  pack: string;
  version: number;
  poses: Pose[];
}

const ID = /^[a-z0-9-]{1,64}$/;
const GHOST_KEYS = new Set([0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].map(String));
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export class PoseValidationError extends Error {}

function fail(path: string, msg: string): never {
  throw new PoseValidationError(`${path}: ${msg}`);
}

const POSE_KEYS = new Set(['id', 'version', 'name', 'contexts', 'shot', 'difficulty', 'tier', 'set', 'facing', 'tips', 'targets', 'ghost']);

export function validatePose(v: unknown, path = 'pose'): Pose {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const k of Object.keys(v)) if (!POSE_KEYS.has(k)) fail(path, `unknown property ${k}`);
  if (typeof v.id !== 'string' || !ID.test(v.id)) fail(`${path}.id`, 'must match ^[a-z0-9-]{1,64}$');
  if (!Number.isInteger(v.version) || (v.version as number) < 1) fail(`${path}.version`, 'must be an integer ≥ 1');
  if (typeof v.name !== 'string' || v.name.length < 1 || v.name.length > 60) fail(`${path}.name`, 'must be 1–60 chars');
  if (!Array.isArray(v.contexts) || v.contexts.length === 0) fail(`${path}.contexts`, 'must be a non-empty array');
  for (const c of v.contexts) if (!(CONTEXTS as readonly string[]).includes(c)) fail(`${path}.contexts`, `unknown context ${String(c)}`);
  if (!['full', 'half', 'selfie'].includes(v.shot as string)) fail(`${path}.shot`, 'must be full, half or selfie');
  if (![1, 2, 3].includes(v.difficulty as number)) fail(`${path}.difficulty`, 'must be 1, 2 or 3');
  if (!['free', 'pro'].includes(v.tier as string)) fail(`${path}.tier`, 'must be free or pro');
  if (v.set !== undefined && !['women', 'men'].includes(v.set as string)) fail(`${path}.set`, 'must be women or men');
  if (v.facing !== undefined && !['front', 'three-quarter', 'side'].includes(v.facing as string)) fail(`${path}.facing`, 'invalid');
  if (!Array.isArray(v.tips) || v.tips.length > 4 || v.tips.some((t) => typeof t !== 'string' || t.length < 1 || t.length > 80)) {
    fail(`${path}.tips`, 'must be up to 4 strings of 1–80 chars');
  }
  if (!isObj(v.targets) || Object.keys(v.targets).length === 0) fail(`${path}.targets`, 'must be a non-empty object');
  for (const [k, t] of Object.entries(v.targets)) {
    if (!(FEATURE_IDS as readonly string[]).includes(k)) fail(`${path}.targets`, `unknown feature ${k}`);
    if (!isObj(t) || !isNum(t.deg)) fail(`${path}.targets.${k}`, 'deg must be a number');
    if (t.w !== undefined && (!isNum(t.w) || t.w <= 0 || t.w > 5)) fail(`${path}.targets.${k}.w`, 'must be in (0, 5]');
    if (t.tol !== undefined && (!isNum(t.tol) || t.tol < 1 || t.tol > 44)) fail(`${path}.targets.${k}.tol`, 'must be in [1, 44]');
  }
  if (!isObj(v.ghost) || Object.keys(v.ghost).length < 5) fail(`${path}.ghost`, 'needs at least 5 points');
  for (const [k, p] of Object.entries(v.ghost)) {
    if (!GHOST_KEYS.has(k)) fail(`${path}.ghost`, `invalid landmark index ${k}`);
    if (!Array.isArray(p) || p.length !== 2 || !p.every((n) => isNum(n) && n >= 0 && n <= 1)) {
      fail(`${path}.ghost.${k}`, 'must be [x, y] within 0–1');
    }
  }
  return v as unknown as Pose;
}

export function validatePack(v: unknown): PosePack {
  if (!isObj(v)) fail('pack', 'must be an object');
  if (typeof v.pack !== 'string' || !ID.test(v.pack)) fail('pack.pack', 'invalid id');
  if (!Number.isInteger(v.version)) fail('pack.version', 'must be an integer');
  if (!Array.isArray(v.poses) || v.poses.length === 0) fail('pack.poses', 'must be a non-empty array');
  const poses = v.poses.map((p, i) => validatePose(p, `pack.poses[${i}]`));
  const ids = new Set<string>();
  for (const p of poses) {
    if (ids.has(p.id)) fail('pack.poses', `duplicate id ${p.id}`);
    ids.add(p.id);
  }
  return { pack: v.pack, version: v.version as number, poses };
}
