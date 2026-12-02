import type { Pose, Pt } from '@posely/pose-engine';
import { RIG_BLUE, RIG_BONES, RIG_NODES, rigPoints, visibleNodes } from '../lib/rig';

/** Pose thumbnail in the same body-diagram style as the live skeleton: blue bones and dots. */
export function PoseThumb({ pose, size = 96 }: { pose: Pose; size?: number }) {
  const r = rigPoints((i) => {
    const g = pose.ghost[String(i)];
    return g ? { x: g[0], y: g[1] } : null;
  });
  const show = visibleNodes(pose.shot);
  const has = (n: (typeof RIG_NODES)[number]) => show.has(n) && !!r[n];
  return (
    <svg className="thumb" width={size} height={size} viewBox="0 0 1 1" role="img" aria-label={`${pose.name} outline`}>
      <g stroke={RIG_BLUE} strokeWidth={0.024} strokeLinecap="round">
        {RIG_BONES.map(([a, b]) => {
          if (!has(a) || !has(b)) return null;
          const pa = r[a] as Pt;
          const pb = r[b] as Pt;
          return <line key={`${a}-${b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} />;
        })}
      </g>
      <g fill={RIG_BLUE} stroke="#fff" strokeWidth={0.008}>
        {RIG_NODES.map((n) => {
          if (!has(n)) return null;
          const p = r[n] as Pt;
          return <circle key={n} cx={p.x} cy={p.y} r={0.024} />;
        })}
      </g>
    </svg>
  );
}
