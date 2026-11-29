/**
 * Generates data/core.json from src/specs.ts.
 * Run: npm run build:poses -w @posely/poses
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { authorPose } from '@posely/pose-engine';
import { CORE_SPECS } from '../src/specs';
import { validatePack } from '../src/validate';

const here = dirname(fileURLToPath(import.meta.url));
const pack = validatePack({ pack: 'core', version: 1, poses: CORE_SPECS.map(authorPose) });
const out = resolve(here, '../data/core.json');
writeFileSync(out, JSON.stringify(pack, null, 2) + '\n');
console.log(`Wrote ${pack.poses.length} poses to ${out}`);
