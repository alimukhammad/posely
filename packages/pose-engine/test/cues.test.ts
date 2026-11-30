import { describe, expect, it } from 'vitest';
import { BANNED_WORDS, candidateKey, CuePicker, cueText, FEATURE_IDS, FEATURES, postureCue, praiseFor, PRAISE_PERFECT, topCandidate } from '../src';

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
    expect(FEATURES.torsoLean.low).toBe('Lean a little to your left');
    expect(FEATURES.torsoLean.high).toBe('Lean a little to your right');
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

  it('thigh cues talk about in/out, because a knee lift is invisible from the front', () => {
    expect(FEATURES.leftThigh.low).toBe('Move your left knee out');
    expect(FEATURES.leftThigh.high).toBe('Bring your left knee in');
  });

  it('hand cues follow where the hand must go, including across the body', () => {
    const cue = FEATURES.leftForearm.cue!;
    // Hand belongs on the hip (−55°), arm hangs straight down (0°): the forearm must
    // swing in toward the body. The old low/high wording said "Lower your left hand".
    expect(cue(0, -55).text).toBe('Bring your left hand in');
    // Hand belongs out to the side (90°) and hangs down: raise it.
    expect(cue(0, 90).text).toBe('Raise your left hand');
    // Hand straight up (180°) but should be level (90°): lower it.
    expect(cue(180, 90).text).toBe('Lower your left hand');
    // Hand at waist height but on the wrong side of the elbow: in / out.
    expect(cue(60, -60).text).toBe('Bring your left hand in');
    expect(cue(-60, 60).text).toBe('Move your left hand out');
    for (const [c, t] of [[0, -55], [180, 90], [60, -60], [-60, 60]] as const) {
      const text = cue(c, t).text;
      expect(text.split(/\s+/).length).toBeLessThanOrEqual(6);
    }
  });

  it('value-based cues keep their own dwell key', () => {
    const c = { id: 'leftForearm' as const, direction: 'high' as const, miss: 0.5, variant: 'up', text: 'Raise your left hand' };
    expect(candidateKey(c)).toBe('leftForearm:up');
    expect(postureCue(c)).toMatchObject({ key: 'leftForearm:up', text: 'Raise your left hand' });
    expect(postureCue({ id: 'headTilt', direction: 'low' }).text).toBe('Tilt your head left');
  });
});
