import { clearAll } from '../lib/storage';
import type { Settings } from '../lib/settings';
import { Sheet } from './Sheet';

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  onClose: () => void;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function SettingsSheet({ settings, onChange, onClose }: Props) {
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });
  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="settings">
        <Toggle label="Voice cues" checked={settings.voice} onChange={(voice) => set({ voice })} />
        <label className="toggle">
          <span>Voice speed</span>
          <input
            type="range"
            min={0.8}
            max={1.3}
            step={0.05}
            value={settings.voiceRate}
            onChange={(e) => set({ voiceRate: Number(e.target.value) })}
            aria-valuetext={`${settings.voiceRate.toFixed(2)} times`}
          />
        </label>
        <Toggle label="Mirror front camera" checked={settings.mirror} onChange={(mirror) => set({ mirror })} />
        <Toggle label="Show ghost outline" checked={settings.showGhost} onChange={(showGhost) => set({ showGhost })} />
        <Toggle label="Auto photo: 2 shots at 95+" checked={settings.autoPhoto} onChange={(autoPhoto) => set({ autoPhoto })} />
        <section className="settings__privacy">
          <h3>Privacy</h3>
          <p>
            Pose tracking runs entirely on this device. Camera frames, body points and photos are never uploaded.
            Photos you take are saved only to this device. Posely keeps only your settings and a yes/no age check in this browser.
          </p>
          <button
            className="btn btn--ghost"
            onClick={() => {
              if (window.confirm('Clear all Posely data stored in this browser?')) {
                clearAll();
                window.location.reload();
              }
            }}
          >
            Clear all local data
          </button>
        </section>
      </div>
    </Sheet>
  );
}
