import type { Context, Pose, PoseSet, ShotMode } from '@posely/pose-engine';
import { POSES } from '@posely/poses';
import { useMemo, useState } from 'react';
import { ProSheet } from './components/ProSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { readAgeGate } from './lib/age';
import { CameraError, openCamera, stopStream, type CameraErrorKind } from './lib/camera';
import { loadSettings, saveSettings, type Settings } from './lib/settings';
import { primeSpeech } from './lib/speech';
import { load, save } from './lib/storage';
import { canOpen, triesLeft, loadTries, recordTry, saveTries, type TryLog } from './lib/trials';
import { CameraPermission } from './screens/CameraPermission';
import { Library } from './screens/Library';
import { LiveCoach } from './screens/LiveCoach';
import { Welcome } from './screens/Welcome';

type Screen = 'welcome' | 'library' | 'permission' | 'coach';

/** Day 1 has no purchases; `?pro` unlocks Pro poses in dev builds only. */
const IS_PRO = import.meta.env.DEV && new URLSearchParams(window.location.search).has('pro');

export function App() {
  const [screen, setScreen] = useState<Screen>(() => (readAgeGate() === 'ok' ? 'library' : 'welcome'));
  const [shot, setShot] = useState<ShotMode>('full');
  const [context, setContext] = useState<Context | 'all'>('all');
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [proPose, setProPose] = useState<Pose | null>(null);
  const [current, setCurrent] = useState<Pose | null>(null);
  const [queue, setQueue] = useState<Pose[]>([]);
  const [camErr, setCamErr] = useState<CameraErrorKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState<TryLog>(loadTries);
  const [poseSet, setPoseSet] = useState<PoseSet>(() => (load<string>('poseSet', 'women') === 'men' ? 'men' : 'women'));
  const setPoses = useMemo(() => POSES.filter((p) => (p.set ?? 'women') === poseSet), [poseSet]);

  /** A Pro pose uses one of its free tries when its camera session actually starts. */
  const enterCoach = (pose: Pose) => {
    const next = recordTry(pose, tries, IS_PRO);
    if (next !== tries) {
      setTries(next);
      saveTries(next);
    }
    setScreen('coach');
  };

  const setSettings = (s: Settings) => {
    setSettingsState(s);
    saveSettings(s);
  };

  const startPose = (pose: Pose) => {
    if (!canOpen(pose, tries, IS_PRO)) {
      setProPose(pose);
      return;
    }
    primeSpeech();
    setCurrent(pose);
    if (load('cameraOk', false)) {
      enterCoach(pose);
    } else {
      setCamErr(null);
      setScreen('permission');
    }
  };

  const allowCamera = async () => {
    primeSpeech();
    setBusy(true);
    try {
      const s = await openCamera(current?.shot === 'selfie' ? 'user' : 'environment');
      stopStream(s);
      save('cameraOk', true);
      setCamErr(null);
      if (current) enterCoach(current);
    } catch (e) {
      setCamErr(e instanceof CameraError ? e.kind : 'error');
    } finally {
      setBusy(false);
    }
  };

  const idx = current ? queue.findIndex((p) => p.id === current.id) : -1;

  return (
    <>
      {screen === 'welcome' && <Welcome onDone={() => setScreen('library')} />}
      {screen === 'library' && (
        <Library
          poses={setPoses}
          set={poseSet}
          onSet={(s) => {
            setPoseSet(s);
            save('poseSet', s);
          }}
          shot={shot}
          context={context}
          isPro={IS_PRO}
          tries={tries}
          onShot={(s) => {
            setShot(s);
            if (context !== 'all' && !setPoses.some((p) => p.shot === s && p.contexts.includes(context))) setContext('all');
          }}
          onContext={setContext}
          onOpen={(p, list) => {
            setQueue(list);
            startPose(p);
          }}
          onSettings={() => setShowSettings(true)}
        />
      )}
      {screen === 'permission' && (
        <CameraPermission error={camErr} busy={busy} onAllow={allowCamera} onBrowse={() => setScreen('library')} />
      )}
      {screen === 'coach' && current && (
        <LiveCoach
          pose={current}
          triesLeft={triesLeft(current, tries, IS_PRO)}
          hasPrev={idx > 0}
          hasNext={idx >= 0 && idx < queue.length - 1}
          onPrev={() => idx > 0 && startPose(queue[idx - 1] as Pose)}
          onNext={() => idx < queue.length - 1 && startPose(queue[idx + 1] as Pose)}
          onBack={() => setScreen('library')}
          settings={settings}
          onSettings={setSettings}
          onOpenSettings={() => setShowSettings(true)}
          onCameraError={(kind) => {
            save('cameraOk', false);
            setCamErr(kind);
            setScreen('permission');
          }}
        />
      )}
      {showSettings && <SettingsSheet settings={settings} onChange={setSettings} onClose={() => setShowSettings(false)} />}
      {proPose && <ProSheet pose={proPose} onClose={() => setProPose(null)} />}
    </>
  );
}

