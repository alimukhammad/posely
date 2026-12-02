import type { CoachFrame, JointState, Pose, Pt, ShotMode } from '@posely/pose-engine';
import { nodeStates, placeGuide, RIG_BLUE, RIG_BONES, RIG_NODES, rigPoints, visibleNodes, type RigNode, type RigPoints } from './rig';

export const COLORS: Record<JointState, string> = {
  good: '#2BD67B',
  close: '#FFC531',
  off: '#FF4D5E',
  unknown: '#9A98A3',
  neutral: RIG_BLUE,
};
const INK = '#14131A';

export interface DrawOptions {
  /** Canvas pixels per CSS pixel, so line widths match the design spec on screen. */
  scale: number;
  showGhost: boolean;
  ghostAlpha: number;
  reducedMotion: boolean;
  tMs: number;
  /** Shot type: hides the legs for half body and the hips too for selfies. */
  mode: ShotMode;
  /** The pose's target, drawn in the middle of the screen while nobody is in view. */
  guide?: Pose['ghost'];
}

type RigStyle = 'user' | 'ghost' | 'guide';

/**
 * Draws the body-diagram skeleton. 'user' is you: blue bones, dots coloured by
 * status. 'ghost' is the target pose laid over you; 'guide' is the same target
 * shown alone (brighter) before you step in.
 */
function drawRig(
  ctx: CanvasRenderingContext2D,
  r: RigPoints,
  show: Set<RigNode>,
  style: RigStyle,
  states: Record<RigNode, JointState> | null,
  o: DrawOptions,
): void {
  const u = 1.4 * o.scale;
  const has = (n: RigNode) => show.has(n) && !!r[n];
  const target = style !== 'user';
  ctx.save();
  if (style === 'ghost') ctx.globalAlpha = o.ghostAlpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (!target) {
    // Dark halo keeps the skeleton readable on bright backgrounds.
    ctx.shadowColor = 'rgba(20,19,26,0.55)';
    ctx.shadowBlur = 3 * u;
  }
  ctx.strokeStyle = target ? (style === 'guide' ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.5)') : RIG_BLUE;
  ctx.lineWidth = (target ? 4.5 : 2.8) * u;
  ctx.beginPath();
  for (const [a, b] of RIG_BONES) {
    if (!has(a) || !has(b)) continue;
    const pa = r[a] as Pt;
    const pb = r[b] as Pt;
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  const rad = 5.5 * u;
  const pulse = o.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin((o.tMs / 1100) * Math.PI * 2);
  for (const n of RIG_NODES) {
    if (!has(n)) continue;
    const p = r[n] as Pt;
    if (target) {
      ctx.strokeStyle = style === 'guide' ? '#FFFFFF' : 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    const st = states?.[n] ?? 'neutral';
    if (st === 'unknown') {
      // Not visible enough to judge: a small grey ring, never a false red.
      ctx.strokeStyle = COLORS.unknown;
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad * 0.7, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    if (st === 'off') {
      // A ring around red joints, so "fix this" never relies on colour alone.
      ctx.strokeStyle = COLORS.off;
      ctx.lineWidth = 2.5 * u;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad * (1.7 + 0.35 * pulse), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS[st];
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8 * u;
    ctx.beginPath();
    ctx.arc(p.x, p.y, st === 'off' || st === 'close' ? rad * 1.15 : rad, 0, Math.PI * 2);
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

/** The part of the canvas actually on screen (the video is cropped to fill it). */
function visibleRect(ctx: CanvasRenderingContext2D, scale: number) {
  const { width, height, clientWidth, clientHeight } = ctx.canvas;
  const w = Math.min(width, (clientWidth || width) * scale);
  const h = Math.min(height, (clientHeight || height) * scale);
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

export function drawFrame(ctx: CanvasRenderingContext2D, f: CoachFrame | null, o: DrawOptions): void {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const show = visibleNodes(o.mode);
  if (!f || !f.present) {
    // Nobody in view yet: show the pose to copy, so people see it straight away.
    if (o.showGhost && o.guide) drawRig(ctx, placeGuide(o.guide, o.mode, visibleRect(ctx, o.scale)), show, 'guide', null, o);
    return;
  }
  if (o.showGhost && f.ghost && o.ghostAlpha > 0.01) {
    const g = f.ghost;
    drawRig(ctx, rigPoints((i) => g[i]), show, 'ghost', null, o);
  }
  drawRig(ctx, rigPoints((i) => f.points[i]), show, 'user', nodeStates(f), o);
  if (f.arrow) drawArrow(ctx, f.arrow.from, f.arrow.to, o.scale);
}
