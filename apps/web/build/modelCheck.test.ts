import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkModel } from './modelCheck';

describe('checkModel (production build gate)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'posely-model-'));
  const file = join(dir, 'pose_landmarker_lite.task');
  writeFileSync(file, 'fake model bytes');
  const sha = createHash('sha256').update('fake model bytes').digest('hex');

  it('passes when the model exists and matches its pinned hash', () => {
    expect(checkModel(file, sha)).toEqual({ ok: true, problems: [] });
    expect(checkModel(file, sha.toUpperCase()).ok).toBe(true);
  });

  it('fails when the model is missing', () => {
    const r = checkModel(join(dir, 'nope.task'), sha);
    expect(r.ok).toBe(false);
    expect(r.problems[0]).toMatch(/missing/);
  });

  it('fails when the hash is not pinned', () => {
    expect(checkModel(file, '').problems[0]).toMatch(/not pinned/);
  });

  it('fails when the file does not match the pin', () => {
    expect(checkModel(file, 'a'.repeat(64)).problems[0]).toMatch(/mismatch/);
  });
});
