import type { Pose } from '@posely/pose-engine';
import { PoseThumb } from './PoseThumb';
import { Sheet } from './Sheet';
import { TRIES_PER_POSE } from '../lib/trials';

/** Day-1 placeholder for the paywall (Stripe Payment Link lands on day 2). */
export function ProSheet({ pose, onClose }: { pose: Pose; onClose: () => void }) {
  return (
    <Sheet title="Unlock Posely Pro" onClose={onClose}>
      <div className="pro">
        <div className="pro__preview">
          <PoseThumb pose={pose} size={88} />
          <div>
            <p className="pro__pose">{pose.name}</p>
            <p className="muted">You've used your {TRIES_PER_POSE} free tries of this pose</p>
          </div>
        </div>
        <ul className="pro__list">
          <li>All 60 model poses, women's and men's, across 10 places</li>
          <li>New themed packs as they come out</li>
          <li>Everything still runs on your device</li>
        </ul>
        <div className="pro__plans">
          <button className="plan" disabled>
            <span>Monthly</span>
            <strong>$4.99</strong>
          </button>
          <button className="plan plan--best" disabled>
            <span>Yearly · best value</span>
            <strong>$29.99</strong>
          </button>
        </div>
        <p className="muted pro__soon">Purchases open soon.</p>
        <button className="btn btn--ghost" onClick={onClose}>
          Maybe later
        </button>
      </div>
    </Sheet>
  );
}
