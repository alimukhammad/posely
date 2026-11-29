import { describe, expect, it } from 'vitest';
import { checkFraming, FramingTracker, type Landmark } from '../src';
import { landmarksFor } from './helpers';

const stand = () => landmarksFor({});

describe('framing', () => {
  it('ok when the whole body is in frame', () => {
    expect(checkFraming(stand(), 'full').kind).toBe('ok');
  });

  it('asks to step back when feet are cut off', () => {
    const l = stand();
    l[27] = { ...l[27]!, y: 1.2 };
    l[28] = { ...l[28]!, y: 1.2 };
    expect(checkFraming(l, 'full')).toEqual({ kind: 'cutOff', text: 'Step back so your feet are visible' });
  });

  it('half body only needs hips; selfie only head and shoulders', () => {
    const l = landmarksFor({}, [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24]);
    expect(checkFraming(l, 'half').kind).toBe('ok');
    const s = landmarksFor({}, [0, 2, 5, 7, 8, 11, 12]);
    expect(checkFraming(s, 'selfie').kind).toBe('ok');
    const noShoulders = s.map((p, i) => (i === 11 ? { ...p, visibility: 0 } : p));
    expect(checkFraming(noShoulders, 'selfie').text).toBe('Hold the camera a bit farther');
    const noNose = s.map((p, i) => (i === 0 ? { ...p, x: -1 } : p));
    expect(checkFraming(noNose, 'selfie').text).toBe('Center your face in the frame');
    const noHips = l.map((p, i) => (i === 23 ? { ...p, y: 1.5 } : p));
    expect(checkFraming(noHips, 'half').text).toBe('Step back so your hips are visible');
  });

  it('reports low light when most in-frame points are below the visibility gate', () => {
    const l = stand().map((p) => ({ ...p, visibility: 0.3 }));
    expect(checkFraming(l, 'full')).toEqual({ kind: 'lowLight', text: 'Move into the light' });
  });

  it('too far and off center', () => {
    const shrink = (l: Landmark[], s: number, dx = 0) => l.map((p) => ({ ...p, x: 0.5 + (p.x - 0.5) * s + dx, y: 0.5 + (p.y - 0.5) * s }));
    expect(checkFraming(shrink(stand(), 0.3), 'full').kind).toBe('tooFar');
    expect(checkFraming(shrink(stand(), 0.5, 0.35), 'full').kind).toBe('offCenter');
    const half = landmarksFor({}, [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24]);
    expect(checkFraming(shrink(half, 0.2), 'half').kind).toBe('tooFar');
    const selfie = landmarksFor({}, [0, 2, 5, 7, 8, 11, 12]);
    expect(checkFraming(shrink(selfie, 0.2), 'selfie').text).toBe('Bring the camera a bit closer');
  });

  it('says "Step into the frame" only after 2 s with nobody', () => {
    const t = new FramingTracker();
    expect(t.update(null, 'full', 0)).toEqual({ kind: 'noPerson', text: null });
    expect(t.update(null, 'full', 1999).text).toBeNull();
    expect(t.update(null, 'full', 2000).text).toBe('Step into the frame');
    expect(t.update(stand(), 'full', 2100).kind).toBe('ok');
    t.reset();
    expect(t.update([], 'full', 5000).text).toBeNull();
  });
});
