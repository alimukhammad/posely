import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { createCoach, CueSpeaker, type CoachFrame, type Pose, type ShotMode } from '@posely/pose-engine';
import { useEffect, useMemo, useRef, useState } from 'react';
import { IconBack, IconGear, IconMuted, IconNext, IconShield, IconSpeaker } from '../components/Icons';
import { PoseThumb } from '../components/PoseThumb';
import { ScoreRing } from '../components/ScoreRing';
import { CameraError, isFrontCamera, openCamera, stopStream, type CameraErrorKind } from '../lib/camera';
import { AutoShutter } from '../lib/autoShutter';
import { drawFrame } from '../lib/draw';
import { canShareToPhotos, grabFrame, photoName, savePhoto, sharePhotos } from '../lib/photo';
import { loadPoseLandmarker, ModelMissingError } from '../lib/poseLandmarker';
import type { Settings } from '../lib/settings';
import { speak, stopSpeaking } from '../lib/speech';
import { SHOT_LABEL } from './Library';

type ModelState =
  | { status: 'loading'; progress: number }
  | { status: 'ready' }
  | { status: 'missing' }
  | { status: 'error'; message: string };

interface Ui {
  present: boolean;
  score: number | null;
  matched: boolean;
  cue: string | null;
  cueKind: 'posture' | 'framing' | 'praise' | null;
  praise: string | null;
}

const INITIAL_UI: Ui = { present: false, score: null, matched: false, cue: null, cueKind: null, praise: null };

interface Props {
  pose: Pose;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onBack: () => void;
  settings: Settings;
  onSettings: (s: Settings) => void;
  onOpenSettings: () => void;
  onCameraError: (kind: CameraErrorKind) => void;
  /** Free tries left after this session (Infinity = not limited). */
  triesLeft: number;
}

export function LiveCoach(props: Props) {
  const { pose, settings } = props;
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const coach = useMemo(() => createCoach({ pose }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const speaker = useMemo(() => new CueSpeaker(), []);
  const shutter = useMemo(() => new AutoShutter(), []);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const propsRef = useRef(props);
  propsRef.current = props;

  const [mode, setMode] = useState<ShotMode>(pose.shot);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const [model, setModel] = useState<ModelState>({ status: 'loading', progress: 0 });
  const [ui, setUi] = useState<Ui>(INITIAL_UI);
  const [front, setFront] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [slowTip, setSlowTip] = useState(false);
  const [bigThumb, setBigThumb] = useState(false);
  const [holdProgress, setHoldProgress] = useState<number | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  // Phones: photos wait here for a tap on "Save to Photos" (browsers open the share sheet only after a tap).
  const [pendingPhotos, setPendingPhotos] = useState<File[] | null>(null);
  const shareMode = useMemo(() => canShareToPhotos(), []);
  const shareModeRef = useRef(shareMode);

  const facing = mode === 'selfie' ? 'user' : 'environment';
  const mirrored = settings.mirror && front;
  const mirroredRef = useRef(mirrored);
  mirroredRef.current = mirrored;

  // Pose and mode changes.
  useEffect(() => {
    coach.setPose(pose);
    setMode(pose.shot);
    speaker.reset();
    shutter.reset();
    setHoldProgress(null);
  }, [pose, coach, speaker, shutter]);
  useEffect(() => {
    if (!photoMsg) return;
    const id = setTimeout(() => setPhotoMsg(null), 3000);
    return () => clearTimeout(id);
  }, [photoMsg]);
  useEffect(() => coach.setMode(mode), [mode, coach]);
  useEffect(() => {
    if (!settings.voice) stopSpeaking();
  }, [settings.voice]);

  // Pause everything while the tab is hidden.
  useEffect(() => {
    const h = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, []);

  // Model: load once (cached across poses).
  useEffect(() => {
    let alive = true;
    loadPoseLandmarker((progress) => alive && setModel({ status: 'loading', progress }))
      .then((lm) => {
        if (!alive) return;
        landmarkerRef.current = lm;
        setModel({ status: 'ready' });
      })
      .catch((e: unknown) => {
        if (!alive) return;
        if (e instanceof ModelMissingError) setModel({ status: 'missing' });
        else setModel({ status: 'error', message: (e as Error)?.message ?? 'Unknown error' });
      });
    return () => {
      alive = false;
    };
  }, []);

  // Camera: starts while the model loads; restarts on facing change or tab return.
  useEffect(() => {
    if (hidden) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    openCamera(facing)
      .then((s) => {
        if (cancelled) return stopStream(s);
        stream = s;
        const v = videoRef.current;
        if (!v) return;
        v.srcObject = s;
        void v.play().catch(() => {});
        setFront(isFrontCamera(s));
      })
      .catch((e: unknown) => {
        if (!cancelled) propsRef.current.onCameraError(e instanceof CameraError ? e.kind : 'error');
      });
    return () => {
      cancelled = true;
      stopStream(stream);
      if (videoRef.current) videoRef.current.srcObject = null;
      coach.reset();
      setUi(INITIAL_UI);
    };
  }, [facing, hidden, coach]);

  // Detection + drawing loop.
  useEffect(() => {
    let raf = 0;
    let stopped = false;
    let last: CoachFrame | null = null;
    let lastVideoTime = -1;
    let frames = 0;
    let windowStart = performance.now();
    let skip = false;
    let slowSince: number | null = null;
    let slowShown = false;
    let tick = 0;
    let ghostAlpha = 1;
    let lastUiAt = 0;
    let lastUi: Ui = INITIAL_UI;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastHold: number | null = null;

    // Clean photos straight from the camera (no skeleton), kept on the device only.
    // Computers: downloaded automatically. Phones with a share sheet: held for "Save to Photos".
    let burst: Promise<File>[] = [];
    const takePhoto = (n: number, finished: boolean) => {
      const video = videoRef.current;
      if (!video) return;
      if (n === 1) burst = [];
      const name = photoName(propsRef.current.pose.id, new Date(), n);
      burst.push(grabFrame(video, mirroredRef.current).then((blob) => new File([blob], name, { type: 'image/jpeg' })));
      if (!reduced) setFlashKey((k) => k + 1);
      if (!finished) return;
      const s = settingsRef.current;
      if (s.voice) speak('Got it', s.voiceRate);
      Promise.all(burst)
        .then((files) => {
          if (shareModeRef.current) {
            setPendingPhotos(files);
            return;
          }
          for (const f of files) savePhoto(f, f.name);
          setPhotoMsg(files.length === 1 ? 'Photo saved to your device' : `${files.length} photos saved to your device`);
        })
        .catch(() => setPhotoMsg('Could not save the photo'));
    };

    const loop = () => {
      if (stopped) return;
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const now = performance.now();
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;

      // Frame-rate guard: every-other-frame detection below 20 fps, tip below 12 fps.
      frames++;
      if (now - windowStart >= 1000) {
        const fps = (frames * 1000) / (now - windowStart);
        frames = 0;
        windowStart = now;
        skip = fps < 20 ? true : fps > 27 ? false : skip;
        if (fps < 12) {
          slowSince ??= now;
          if (!slowShown && now - slowSince > 3000) {
            slowShown = true;
            setSlowTip(true);
          }
        } else slowSince = null;
      }
      tick++;

      const lm = landmarkerRef.current;
      if (lm && video.readyState >= 2 && video.videoWidth > 0 && video.currentTime !== lastVideoTime && !(skip && tick % 2)) {
        lastVideoTime = video.currentTime;
        const res = lm.detectForVideo(video, now);
        const f = coach.update(res.landmarks[0] ?? null, now, { width: video.videoWidth, height: video.videoHeight });
        last = f;

        const s = settingsRef.current;
        if (s.voice) {
          let say: string | null = null;
          if (f.holdCue) say = speaker.next(f.holdCue, now, true);
          else if (f.cue && f.cue.kind !== 'praise') say = speaker.next(f.cue.text, now);
          if (say) speak(say, s.voiceRate);
        }

        if (s.autoPhoto) {
          const ev = shutter.update(f.score, f.present, now);
          if (ev.holdProgress === 0 && s.voice) speak('Hold still', s.voiceRate);
          const hold = ev.holdProgress === null ? null : Math.round(ev.holdProgress * 20) / 20;
          if (hold !== lastHold) {
            lastHold = hold;
            setHoldProgress(hold);
          }
          if (ev.fire !== null) takePhoto(ev.fire, ev.finished);
        } else if (lastHold !== null) {
          lastHold = null;
          setHoldProgress(null);
        }

        const next: Ui = {
          present: f.present,
          score: f.score,
          matched: f.matched,
          cue: f.cue?.text ?? null,
          cueKind: f.cue?.kind ?? null,
          praise: f.praise,
        };
        const cueChanged = next.cue !== lastUi.cue || next.matched !== lastUi.matched || next.present !== lastUi.present;
        if (cueChanged || (now - lastUiAt > 100 && next.score !== lastUi.score)) {
          lastUi = next;
          lastUiAt = now;
          setUi(next);
        }
      }

      if (video.videoWidth && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx || !canvas.width) return;
      const cover = Math.max(canvas.clientWidth / canvas.width, canvas.clientHeight / canvas.height) || 1;
      const target = last?.matched ? 0 : 1;
      ghostAlpha = reduced ? target : ghostAlpha + (target - ghostAlpha) * 0.08;
      drawFrame(ctx, last, {
        scale: 1 / cover,
        showGhost: settingsRef.current.showGhost,
        ghostAlpha,
        reducedMotion: reduced,
        tMs: now,
        mode: modeRef.current,
        guide: propsRef.current.pose.ghost,
      });
    };
    raf = requestAnimationFrame(loop);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stopSpeaking();
    };
  }, [coach, speaker, shutter]);

  // Keyboard: M mute, ←/→ change pose, Esc back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName)) return;
      const p = propsRef.current;
      if (e.key === 'm' || e.key === 'M') p.onSettings({ ...p.settings, voice: !p.settings.voice });
      else if (e.key === 'ArrowLeft' && p.hasPrev) p.onPrev();
      else if (e.key === 'ArrowRight' && p.hasNext) p.onNext();
      else if (e.key === 'Escape') p.onBack();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  let banner: string;
  if (model.status === 'loading') banner = 'Getting your coach ready…';
  else if (model.status !== 'ready') banner = 'Coach unavailable';
  else if (!ui.present && settings.showGhost && (!ui.cue || ui.cue === 'Step into the frame')) banner = 'Step into the outline';
  else banner = ui.cue ?? (ui.present ? 'Match the outline' : 'Step into the frame');

  return (
    <main className="coach">
      <div className={`stage ${mirrored ? 'is-mirrored' : ''}`}>
        <video ref={videoRef} playsInline muted autoPlay aria-label="Live camera preview" />
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>

      <header className="coach__top chrome">
        <button className="icon-btn" onClick={props.onBack} aria-label="Back to poses">
          <IconBack />
        </button>
        <div className="coach__title">
          <span className="coach__name">{pose.name}</span>
          {props.triesLeft !== Infinity && (
            <span className="coach__trial">
              {props.triesLeft === 0
                ? 'Last free try'
                : `Free try · ${props.triesLeft} ${props.triesLeft === 1 ? 'try' : 'tries'} left`}
            </span>
          )}
          <div className="segmented segmented--dark" role="radiogroup" aria-label="Shot type">
            {(Object.keys(SHOT_LABEL) as ShotMode[]).map((m) => (
              <button key={m} role="radio" aria-checked={mode === m} className={mode === m ? 'is-on' : ''} onClick={() => setMode(m)}>
                {SHOT_LABEL[m]}
              </button>
            ))}
          </div>
        </div>
        <button
          className="icon-btn"
          onClick={() => props.onSettings({ ...settings, voice: !settings.voice })}
          aria-label={settings.voice ? 'Mute voice (M)' : 'Unmute voice (M)'}
          aria-pressed={!settings.voice}
        >
          {settings.voice ? <IconSpeaker /> : <IconMuted />}
        </button>
        <button className="icon-btn" onClick={props.onOpenSettings} aria-label="Settings">
          <IconGear />
        </button>
      </header>

      <div className={`coach__cue chrome cue--${ui.matched ? 'good' : ui.cueKind ?? 'none'}`} role="status" aria-live="polite">
        <span className="cue__text">{banner}</span>
        {ui.praise && !ui.matched && <span className="cue__praise">{ui.praise}</span>}
      </div>

      <div className="coach__score">
        <ScoreRing score={model.status === 'ready' ? ui.score : null} />
      </div>

      {model.status === 'loading' && (
        <div className="coach__loading chrome" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(model.progress * 100)} aria-label="Loading the pose coach">
          <div className="bar">
            <i style={{ width: `${Math.round(model.progress * 100)}%` }} />
          </div>
          <p>
            <IconShield width={16} height={16} /> Runs on your device — nothing is uploaded.
          </p>
        </div>
      )}
      {(model.status === 'missing' || model.status === 'error') && (
        <div className="coach__panel chrome" role="alert">
          <h2>The coach couldn’t start</h2>
          {model.status === 'missing' ? (
            <p>
              The pose model file is missing.
              {import.meta.env.DEV && (
                <>
                  {' '}
                  Run <code>scripts/fetch-model.sh</code> to add <code>apps/web/public/models/pose_landmarker_lite.task</code>, then reload.
                </>
              )}
            </p>
          ) : (
            <p>{model.message}. Check your connection and reload.</p>
          )}
          <button className="btn btn--primary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      )}
      {holdProgress !== null && (
        <div className="coach__shutter chrome" role="status">
          <span>Hold still — taking 2 photos</span>
          <div className="bar" aria-hidden="true">
            <i style={{ width: `${Math.round(holdProgress * 100)}%` }} />
          </div>
        </div>
      )}
      {flashKey > 0 && <div key={flashKey} className="coach__flash" aria-hidden="true" />}
      {pendingPhotos && (
        <div className="coach__save chrome" role="dialog" aria-label="Save your photos">
          <span>{pendingPhotos.length === 1 ? 'Your photo is ready' : `${pendingPhotos.length} photos ready`}</span>
          <div className="coach__save-actions">
            <button
              className="btn btn--primary"
              onClick={async () => {
                const files = pendingPhotos;
                const r = await sharePhotos(files);
                if (r === 'cancelled') return; // sheet closed: keep the photos and the button
                if (r === 'failed') for (const f of files) savePhoto(f, f.name);
                setPendingPhotos(null);
                setPhotoMsg(r === 'shared' ? 'Done' : `${files.length} photos downloaded`);
              }}
            >
              Save to Photos
            </button>
            <button
              className="btn btn--ghost"
              onClick={() => {
                for (const f of pendingPhotos) savePhoto(f, f.name);
                setPendingPhotos(null);
                setPhotoMsg(`${pendingPhotos.length} photos downloaded`);
              }}
            >
              Download
            </button>
            <button className="icon-btn" onClick={() => setPendingPhotos(null)} aria-label="Discard photos">
              ×
            </button>
          </div>
        </div>
      )}
      {photoMsg && (
        <div className="coach__toast coach__toast--photo chrome" role="status">
          {photoMsg}
        </div>
      )}
      {slowTip && (
        <div className="coach__toast chrome" role="status">
          Tracking is slow on this device. Closing other tabs can help.
          <button className="icon-btn" onClick={() => setSlowTip(false)} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}

      <footer className="coach__bottom chrome">
        <button className="icon-btn icon-btn--lg" onClick={props.onPrev} disabled={!props.hasPrev} aria-label="Previous pose (←)">
          <IconBack />
        </button>
        <button
          className={`coach__ref ${bigThumb ? 'is-big' : ''}`}
          onClick={() => setBigThumb((b) => !b)}
          aria-label={bigThumb ? 'Shrink reference pose' : 'Enlarge reference pose'}
          aria-expanded={bigThumb}
        >
          <PoseThumb pose={pose} size={bigThumb ? 180 : 64} />
          {bigThumb && (
            <ul className="coach__tips">
              {pose.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
        </button>
        <button className="icon-btn icon-btn--lg" onClick={props.onNext} disabled={!props.hasNext} aria-label="Next pose (→)">
          <IconNext />
        </button>
      </footer>
    </main>
  );
}
