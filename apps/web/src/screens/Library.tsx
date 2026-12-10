import { CONTEXTS, type Context, type Pose, type PoseSet, type ShotMode } from '@posely/pose-engine';
import { IconGear, IconLock } from '../components/Icons';
import { triesLeft, type TryLog } from '../lib/trials';
import { Logo } from '../components/Logo';
import { PoseThumb } from '../components/PoseThumb';

export const CONTEXT_LABEL: Record<Context, string> = {
  sitting: 'Sitting',
  travel: 'Travel',
  events: 'Events',
  fitness: 'Fitness',
  beach: 'Beach',
  city: 'City',
  casual: 'Casual',
  'date-night': 'Date night',
  headshot: 'Headshot',
  selfie: 'Selfie',
};

export const SET_LABEL: Record<PoseSet, string> = { women: 'Women', men: 'Men' };

export const SHOT_LABEL: Record<ShotMode, string> = { full: 'Full body', half: 'Half body', selfie: 'Selfie' };
const SHOT_TIP: Record<ShotMode, string> = {
  full: 'Rear camera, 1.5–3 m away',
  half: 'Waist up, about 1 m away',
  selfie: 'Front camera, arm’s length',
};

interface Props {
  poses: Pose[];
  set: PoseSet;
  onSet: (s: PoseSet) => void;
  shot: ShotMode;
  context: Context | 'all';
  isPro: boolean;
  tries: TryLog;
  onShot: (s: ShotMode) => void;
  onContext: (c: Context | 'all') => void;
  onOpen: (pose: Pose, list: Pose[]) => void;
  onSettings: () => void;
}

export function filterPoses(poses: Pose[], shot: ShotMode, context: Context | 'all'): Pose[] {
  return poses
    .filter((p) => p.shot === shot && (context === 'all' || p.contexts.includes(context)))
    .sort((a, b) => Number(a.tier === 'pro') - Number(b.tier === 'pro') || a.difficulty - b.difficulty);
}

export function Library({ poses, set, onSet, shot, context, isPro, tries, onShot, onContext, onOpen, onSettings }: Props) {
  const list = filterPoses(poses, shot, context);
  const contexts = CONTEXTS.filter((c) => poses.some((p) => p.shot === shot && p.contexts.includes(c)));
  return (
    <main className="page library">
      <header className="topbar">
        <Logo />
        <button className="icon-btn" onClick={onSettings} aria-label="Settings">
          <IconGear />
        </button>
      </header>
      <h1 className="h2">Pick a pose</h1>
      <div className="segmented segmented--set" role="radiogroup" aria-label="Pose style">
        {(Object.keys(SET_LABEL) as PoseSet[]).map((s) => (
          <button key={s} role="radio" aria-checked={set === s} className={set === s ? 'is-on' : ''} onClick={() => onSet(s)}>
            {SET_LABEL[s]}
          </button>
        ))}
      </div>
      <div className="segmented" role="radiogroup" aria-label="Shot type">
        {(Object.keys(SHOT_LABEL) as ShotMode[]).map((s) => (
          <button key={s} role="radio" aria-checked={shot === s} className={shot === s ? 'is-on' : ''} onClick={() => onShot(s)}>
            {SHOT_LABEL[s]}
          </button>
        ))}
      </div>
      <p className="muted small">{SHOT_TIP[shot]}</p>
      <div className="chips" role="group" aria-label="Filter by place">
        {(['all', ...contexts] as const).map((c) => (
          <button key={c} className={`chip ${context === c ? 'is-on' : ''}`} aria-pressed={context === c} onClick={() => onContext(c)}>
            {c === 'all' ? 'All' : CONTEXT_LABEL[c]}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="muted">No poses here yet — try another place.</p>
      ) : (
        <ul className="grid">
          {list.map((p) => {
            const left = triesLeft(p, tries, isPro);
            const locked = left === 0;
            const trial = p.tier === 'pro' && left > 0 && left !== Infinity;
            return (
              <li key={p.id}>
                <button className="card" onClick={() => onOpen(p, list)} aria-label={`${p.name}${locked ? ', Pro, locked' : trial ? `, Pro, ${left} free ${left === 1 ? 'try' : 'tries'} left` : ''}`}>
                  <span className="card__thumb">
                    <PoseThumb pose={p} />
                    {locked && (
                      <span className="badge badge--pro">
                        <IconLock /> Pro
                      </span>
                    )}
                    {trial && (
                      <span className="badge badge--try">
                        Pro · {left} {left === 1 ? 'try' : 'tries'}
                      </span>
                    )}
                    {p.tier === 'free' && <span className="badge badge--free">Free</span>}
                  </span>
                  <span className="card__name">{p.name}</span>
                  <span className="card__meta">
                    <span className="dots" aria-label={`Difficulty ${p.difficulty} of 3`}>
                      {[1, 2, 3].map((d) => (
                        <i key={d} className={d <= p.difficulty ? 'on' : ''} />
                      ))}
                    </span>
                    <span>{p.contexts.map((c) => CONTEXT_LABEL[c]).slice(0, 2).join(' · ')}</span>
                  </span>
                  <span className="card__tips">{p.tips[0]}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
