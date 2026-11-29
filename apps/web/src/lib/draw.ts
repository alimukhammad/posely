import { BODY_POINTS, BONES, type CoachFrame, type JointState, type Pt } from '@posely/pose-engine';

export const COLORS: Record<JointState, string> = {
  good: '#2BD67B',
  close: '#FFC531',
  off: '#FF4D5E',
  unknown: '#9A98A3',
  neutral: 'rgba(255,255,255,0.9)',
};
const INK = '#14131A';

export interface DrawOptions {
  /** Canvas pixels per CSS pixel, so line widths match the design spec on screen. */
  scale: number;
  showGhost: boolean;
  ghostAlpha: number;
  reducedMotion: boolean;
  tMs: number;
}

const GHOST_BONES: readonly (readonly [number, number])[] = [...BONES, [7, 8]];

function drawGhost(ctx: CanvasRenderingContext2D, ghost: (Pt | null)[], o: DrawOptions): void {
  if (o.ghostAlpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = 0.35 * o.ghostAlpha;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10 * o.scale;
  ctx.shadowColor = 'rgba(255,255,255,0.6)';
  ctx.shadowBlur = 8 * o.scale;
  ctx.beginPath();
  for (const [a, b] of GHOST_BONES) {
    const pa = ghost[a];
    const pb = ghost[b];
    if (!pa || !pb) continue;
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
  }
  ctx.stroke();
  const l = ghost[7];
  const r = ghost[8];
  if (l && r) {
    const c = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 };
    const rad = Math.hypot(l.x - r.x, l.y - r.y) * 0.75;
    ctx.beginPath();
    ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLimbs(ctx: CanvasRenderingContext2D, f: CoachFrame, o: DrawOptions): void {
  const pulse = o.reducedMotion ? 1 : 0.65 + 0.35 * Math.sin((o.tMs / 1200) * Math.PI * 2);
  BONES.forEach(([a, b], i) => {
    const pa = f.points[a];
    const pb = f.points[b];
    if (!pa || !pb) return;
    const st = f.limbs[i] ?? 'neutral';
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS[st];
    ctx.lineWidth = (st === 'off' ? 5 : st === 'neutral' ? 3 : 4) * o.scale;
    if (st === 'off') ctx.globalAlpha = pulse;
    if (st === 'unknown') ctx.setLineDash([6 * o.scale, 6 * o.scale]);
    // Dark outline keeps limbs readable on bright backgrounds.
    ctx.shadowColor = 'rgba(20,19,26,0.55)';
    ctx.shadowBlur = 3 * o.scale;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.restore();
  });
}

/** Joint markers change shape as well as color, so color is never the only signal. */
function drawJoint(ctx: CanvasRenderingContext2D, p: Pt, st: JointState, s: number): void {
  ctx.save();
  ctx.lineWidth = 3 * s;
  const r = 8 * s;
  switch (st) {
    case 'good':
      ctx.fillStyle = COLORS.good;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'close':
      ctx.strokeStyle = COLORS.close;
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, Math.PI, Math.PI * 2);
      ctx.stroke();
      break;
    case 'off': {
      ctx.strokeStyle = COLORS.off;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 2 * s, 0, Math.PI * 2);
      ctx.stroke();
      const d = r * 0.6;
      ctx.beginPath();
      ctx.moveTo(p.x - d, p.y - d);
      ctx.lineTo(p.x + d, p.y + d);
      ctx.moveTo(p.x + d, p.y - d);
      ctx.lineTo(p.x - d, p.y + d);
      ctx.stroke();
      break;
    }
    case 'unknown':
      ctx.fillStyle = COLORS.unknown;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    default:
      ctx.fillStyle = COLORS.neutral;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1 * s;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
  }
  ctx.restore();
}

function drawArrow(ctx: CanvasRenderingContext2D, from: Pt, to: Pt, s: number): void {
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  const len = Math.min(Math.hypot(to.x - from.x, to.y - from.y), 140 * s);
  const end = { x: from.x + Math.cos(ang) * len, y: from.y + Math.sin(ang) * len };
  const head = 16 * s;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(end.x, end.y);
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(end.x - head * Math.cos(ang - 0.5), end.y - head * Math.sin(ang - 0.5));
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(end.x - head * Math.cos(ang + 0.5), end.y - head * Math.sin(ang + 0.5));
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9 * s;
  path();
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5 * s;
  path();
  ctx.stroke();
  ctx.restore();
}

export function drawFrame(ctx: CanvasRenderingContext2D, f: CoachFrame | null, o: DrawOptions): void {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (!f || !f.present) return;
  if (o.showGhost && f.ghost) drawGhost(ctx, f.ghost, o);
  drawLimbs(ctx, f, o);
  for (const i of BODY_POINTS) {
    const p = f.points[i];
    if (p) drawJoint(ctx, p, f.joints[i] ?? 'neutral', o.scale);
  }
  if (f.arrow) drawArrow(ctx, f.arrow.from, f.arrow.to, o.scale);
}
