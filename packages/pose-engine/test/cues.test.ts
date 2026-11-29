import { describe, expect, it } from 'vitest';
import { BANNED_WORDS, CuePicker, cueText, FEATURE_IDS, FEATURES, praiseFor, PRAISE_PERFECT, topCandidate } from '../src';

describe('cues', () => {
  it('every cue is verb-first-ish, under 6 words and free of banned words', () => {
    for (const id of FEATURE_IDS) {
      for (const dir of ['low', 'high'] as const) {
        const text = cueText(id, dir);
        expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(6);
        for (const w of BANNED_WORDS) expect(text.toLowerCase()).not.toMatch(new RegExp(`\\b${w}\\b`));
      }
    }
  });

  it('uses the doc phrasing for shoulder tilt, head tilt and torso lean', () => {
    expect(FEATURES.shoulderTilt.low).toBe('Drop your left shoulder');
    expect(FEATURES.shoulderTilt.high).toBe('Drop your right shoulder');
    expect(FEATURES.headTilt.low).toBe('Tilt your head left');
    expect(FEATURES.torsoLean.low).toBe('Lean in slightly');
    expect(FEATURES.torsoLean.high).toBe('Stand a bit taller');
  });

  it('picks the largest weighted miss', () => {
    expect(topCandidate([])).toBeNull();
    expect(
      topCandidate([
        { id: 'leftElbow', direction: 'low', miss: 0.2 },
        { id: 'headTilt', direction: 'high', miss: 0.5 },
      ])?.id,
    ).toBe('headTilt');
  });

  it('a new cue must stay on top for 600 ms before replacing the current one', () => {
    const p = new CuePicker();
    const a = { id: 'leftElbow' as const, direction: 'low' as const, miss: 0.5 };
    const b = { id: 'headTilt' as const, direction: 'high' as const, miss: 0.8 };
    expect(p.pick([a], 0)?.featureId).toBe('leftElbow');
    expect(p.pick([a, b], 100)?.featureId).toBe('leftElbow');
    expect(p.pick([a, b], 500)?.featureId).toBe('leftElbow');
    expect(p.pick([a, b], 700)?.featureId).toBe('headTilt');
    // Flicker resets the pending timer.
    const c = { id: 'rightElbow' as const, direction: 'high' as const, miss: 0.9 };
    expect(p.pick([a, b, c], 800)?.featureId).toBe('headTilt');
    expect(p.pick([a, b], 900)?.featureId).toBe('headTilt');
    // Current cue fixed → switch immediately.
    expect(p.pick([a], 950)?.featureId).toBe('leftElbow');
    expect(p.pick([], 1000)).toBeNull();
    p.reset();
  });

  it('praise', () => {
    expect(praiseFor(90, true)).toBe(PRAISE_PERFECT);
    expect(praiseFor(80, false)).toBe('Nearly there');
    expect(praiseFor(60, false)).toBeNull();
    expect(praiseFor(null, false)).toBeNull();
  });
});
