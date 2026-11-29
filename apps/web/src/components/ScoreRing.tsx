import { MATCH_ON } from '@posely/pose-engine';

const R = 52;
const C = 2 * Math.PI * R;

/** 0–100 ring that fills and turns green at 85. */
export function ScoreRing({ score }: { score: number | null }) {
  const v = score ?? 0;
  const matched = v >= MATCH_ON;
  return (
    <div className={`ring ${matched ? 'ring--good' : ''}`} role="img" aria-label={score === null ? 'Score not available' : `Match score ${v} of 100`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={R} className="ring__track" />
        <circle
          cx="60"
          cy="60"
          r={R}
          className="ring__fill"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - v / 100)}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <span className="ring__value" aria-hidden="true">
        {score === null ? '–' : v}
      </span>
    </div>
  );
}
