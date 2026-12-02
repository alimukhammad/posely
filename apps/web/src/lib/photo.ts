/**
 * Photos are taken from the camera frame only: no skeleton, dots or text.
 * They are saved straight to the device and never uploaded.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** e.g. posely-casual-hand-on-hip-20261202-160512-1.jpg (local time). */
export function photoName(poseId: string, when: Date, n: number): string {
  const d = `${when.getFullYear()}${pad(when.getMonth() + 1)}${pad(when.getDate())}`;
  const t = `${pad(when.getHours())}${pad(when.getMinutes())}${pad(when.getSeconds())}`;
  const safe = poseId.replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'pose';
  return `posely-${safe}-${d}-${t}-${n}.jpg`;
}

/** Grabs the current video frame at full camera resolution, mirrored to match the preview if needed. */
export function grabFrame(video: HTMLVideoElement, mirror: boolean): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = video.videoWidth;
  c.height = video.videoHeight;
  const ctx = c.getContext('2d');
  if (!ctx || !c.width) return Promise.reject(new Error('No camera frame'));
  if (mirror) {
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, c.width, c.height);
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode photo'))), 'image/jpeg', 0.92),
  );
}

/** Saves a photo to the device's downloads. */
export function savePhoto(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
