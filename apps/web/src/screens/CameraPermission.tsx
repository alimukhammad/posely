import { IconBack, IconCamera, IconShield } from '../components/Icons';
import type { CameraErrorKind } from '../lib/camera';

function recoverySteps(): string[] {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) {
    return ['Open the Settings app, then Safari → Camera', 'Choose “Allow” (or “Ask”)', 'Come back here and reload the page'];
  }
  if (/Firefox\//.test(ua)) {
    return ['Click the camera icon left of the address bar', 'Remove the “Blocked” camera permission', 'Reload the page and allow the camera'];
  }
  if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) {
    return ['Open Safari → Settings for This Website', 'Set Camera to “Allow”', 'Reload the page'];
  }
  return ['Click the camera icon in the address bar', 'Choose “Always allow”, then Done', 'Reload the page'];
}

interface Props {
  error: CameraErrorKind | null;
  busy: boolean;
  onAllow: () => void;
  onBrowse: () => void;
}

export function CameraPermission({ error, busy, onAllow, onBrowse }: Props) {
  if (error === 'denied') {
    return (
      <main className="page page--center perm">
        <IconCamera width={48} height={48} />
        <h1 className="h2">Camera is turned off for Posely</h1>
        <p className="lead">To get live coaching, turn it back on:</p>
        <ol className="perm__steps">
          {recoverySteps().map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <button className="btn btn--primary" onClick={onAllow} disabled={busy}>
          Try again
        </button>
        <button className="btn btn--ghost" onClick={onBrowse}>
          Browse poses without camera
        </button>
      </main>
    );
  }
  if (error === 'nocamera' || error === 'insecure' || error === 'error') {
    const msg =
      error === 'nocamera'
        ? 'No camera detected'
        : error === 'insecure'
          ? 'The camera needs a secure (https) connection'
          : 'The camera could not start';
    return (
      <main className="page page--center perm">
        <IconCamera width={48} height={48} />
        <h1 className="h2">{msg}</h1>
        <p className="lead">You can still browse poses and their tips.</p>
        <button className="btn btn--primary" onClick={onAllow} disabled={busy}>
          Try again
        </button>
        <button className="btn btn--ghost" onClick={onBrowse}>
          Browse poses without camera
        </button>
      </main>
    );
  }
  return (
    <main className="page page--center perm">
      <button className="icon-btn perm__back" onClick={onBrowse} aria-label="Back to poses">
        <IconBack />
      </button>
      <IconCamera width={48} height={48} />
      <h1 className="h2">Posely needs your camera</h1>
      <p className="lead">We use it to see your pose and guide you live, joint by joint.</p>
      <p className="privacy">
        <IconShield />
        <span>
          <strong>Everything stays on this device.</strong> No video, photo or body data is ever uploaded.
        </span>
      </p>
      <button className="btn btn--primary btn--wide" onClick={onAllow} disabled={busy}>
        {busy ? 'Waiting for permission…' : 'Allow camera'}
      </button>
    </main>
  );
}
