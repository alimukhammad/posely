import { BONES, type Pose } from '@posely/pose-engine';

/** Stick-figure thumbnail drawn from the pose's ghost data. */
export function PoseThumb({ pose, size = 96 }: { pose: Pose; size?: number }) {
  const g = pose.ghost;
  const p = (i: number) => g[String(i)];
  const l = p(7);
  const r = p(8);
  const head = l && r ? { cx: (l[0] + r[0]) / 2, cy: (l[1] + r[1]) / 2, r: Math.hypot(l[0] - r[0], l[1] - r[1]) * 0.75 } : null;
  const ls = p(11);
  const rs = p(12);
  const neck = head && ls && rs ? { x: (ls[0] + rs[0]) / 2, y: (ls[1] + rs[1]) / 2 } : null;
  return (
    <svg className="thumb" width={size} height={size} viewBox="0 0 1 1" role="img" aria-label={`${pose.name} outline`}>
      <g stroke="currentColor" strokeWidth={0.028} strokeLinecap="round" fill="none">
        {BONES.map(([a, b]) => {
          const pa = p(a);
          const pb = p(b);
          return pa && pb ? <line key={`${a}-${b}`} x1={pa[0]} y1={pa[1]} x2={pb[0]} y2={pb[1]} /> : null;
        })}
        {head && <circle cx={head.cx} cy={head.cy} r={head.r} />}
        {head && neck && <line x1={neck.x} y1={neck.y} x2={head.cx} y2={head.cy + head.r} />}
      </g>
    </svg>
  );
}
