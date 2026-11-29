import core from '../data/core.json';
import { validatePack } from './validate';

export * from './validate';

/** The built-in core pack, validated at load. */
export const CORE_PACK = validatePack(core);
export const POSES = CORE_PACK.poses;
