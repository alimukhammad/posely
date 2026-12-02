import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

export interface ModelCheck {
  ok: boolean;
  problems: string[];
}

/**
 * Production builds must ship the pose model with a pinned SHA-256 that
 * matches it. Without this, `vite build` succeeded with no model (the live
 * site showed "The coach couldn't start") or with an empty pin (the browser
 * ran the model with no integrity check).
 */
export function checkModel(modelPath: string, pinnedSha256: string): ModelCheck {
  const problems: string[] = [];
  if (!existsSync(modelPath)) {
    problems.push(`pose model missing at ${modelPath}`);
  } else if (!pinnedSha256) {
    problems.push('model SHA-256 is not pinned in src/generated/model-hash.ts');
  } else {
    const actual = createHash('sha256').update(readFileSync(modelPath)).digest('hex');
    if (actual !== pinnedSha256.toLowerCase()) {
      problems.push(`model SHA-256 mismatch: file is ${actual}, pinned ${pinnedSha256}`);
    }
  }
  return { ok: problems.length === 0, problems };
}
