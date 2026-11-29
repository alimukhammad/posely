import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { MODEL_FILE, MODEL_SHA256 } from '../generated/model-hash';

export class ModelMissingError extends Error {}

const base = (): string => new URL(import.meta.env.BASE_URL, window.location.href).href;

async function fetchModel(onProgress: (p: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const res = await fetch(`${base()}models/${MODEL_FILE}`);
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok || type.includes('text/html')) throw new ModelMissingError(`models/${MODEL_FILE} not found`);
  const total = Number(res.headers.get('content-length')) || 5_500_000;
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    onProgress(1);
    return buf;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(Math.min(0.99, got / total));
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  onProgress(1);
  return out;
}

async function verify(bytes: Uint8Array<ArrayBuffer>): Promise<void> {
  if (!MODEL_SHA256) {
    if (import.meta.env.PROD) console.warn('Posely: model hash not pinned; run scripts/fetch-model.sh');
    return;
  }
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  if (hex !== MODEL_SHA256) throw new Error('Pose model failed its integrity check');
}

let pending: Promise<PoseLandmarker> | null = null;

/** Load (once) the lite PoseLandmarker in VIDEO mode, GPU first with CPU fallback. */
export function loadPoseLandmarker(onProgress: (p: number) => void = () => {}): Promise<PoseLandmarker> {
  if (!pending) {
    pending = (async () => {
      const [bytes, vision] = await Promise.all([fetchModel(onProgress), import('@mediapipe/tasks-vision')]);
      await verify(bytes);
      const fileset = await vision.FilesetResolver.forVisionTasks(`${base()}models/wasm`);
      const make = (delegate: 'GPU' | 'CPU') =>
        vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetBuffer: bytes, delegate },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      try {
        return await make('GPU');
      } catch {
        return await make('CPU');
      }
    })();
    pending.catch(() => {
      pending = null;
    });
  }
  return pending;
}
