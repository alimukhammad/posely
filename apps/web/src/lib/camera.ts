export type CameraErrorKind = 'denied' | 'nocamera' | 'insecure' | 'error';
export type Facing = 'user' | 'environment';

export class CameraError extends Error {
  constructor(readonly kind: CameraErrorKind, message: string) {
    super(message);
  }
}

export function classifyCameraError(e: unknown): CameraErrorKind {
  const name = (e as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'nocamera';
  return 'error';
}

/** 720p video only — no audio track is ever requested. */
export async function openCamera(facing: Facing): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraError('insecure', 'Camera access needs HTTPS');
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  } catch (e) {
    throw new CameraError(classifyCameraError(e), (e as Error)?.message ?? 'Camera failed');
  }
}

export function stopStream(s: MediaStream | null): void {
  s?.getTracks().forEach((t) => t.stop());
}

/** Laptop webcams usually report no facingMode: treat them as front cameras. */
export function isFrontCamera(s: MediaStream): boolean {
  const fm = s.getVideoTracks()[0]?.getSettings().facingMode;
  return fm !== 'environment';
}
