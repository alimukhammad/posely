import type { Pose } from '@posely/pose-engine';
import { useState, type FormEvent } from 'react';
import { PoseThumb } from './PoseThumb';
import { Sheet } from './Sheet';
import { TRIES_PER_POSE } from '../lib/trials';
import { checkInterest, interestReady, rememberSignUp, sendInterest, signedUpName, type Interest } from '../lib/interest';

/** "Tell me when Pro opens": name + email, emailed to the owner. */
function InterestForm() {
  const [done, setDone] = useState<string | null>(signedUpName);
  const [v, setV] = useState<Interest>({ name: '', email: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof Interest, string>>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle');
  const [trap, setTrap] = useState('');

  if (done) {
    return (
      <p className="interest__done" role="status">
        You're on the list, {done}. We'll email you when Pro opens.
      </p>
    );
  }
  if (!interestReady()) return <p className="muted pro__soon">Purchases open soon.</p>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problems = checkInterest(v);
    setErrors(problems ?? {});
    if (problems) return;
    if (trap) {
      setDone(v.name.trim()); // a bot filled the hidden field: pretend it worked, send nothing
      return;
    }
    setState('sending');
    const result = await sendInterest(v);
    if (result === 'sent') {
      rememberSignUp(v.name);
      setDone(v.name.trim());
    } else setState('failed');
  };

  return (
    <form className="interest" onSubmit={submit} noValidate>
      <p className="interest__title">Pro opens soon. Want to know first?</p>
      <label className="field">
        <span>Name</span>
        <input
          name="name"
          autoComplete="name"
          value={v.name}
          maxLength={80}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? 'interest-name-err' : undefined}
          onChange={(e) => setV({ ...v, name: e.target.value })}
        />
        {errors.name && <small id="interest-name-err">{errors.name}</small>}
      </label>
      <label className="field">
        <span>Email</span>
        <input
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={v.email}
          maxLength={254}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'interest-email-err' : undefined}
          onChange={(e) => setV({ ...v, email: e.target.value })}
        />
        {errors.email && <small id="interest-email-err">{errors.email}</small>}
      </label>
      <input className="interest__trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} />
      <button className="btn btn--primary" type="submit" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Notify me'}
      </button>
      {state === 'failed' && (
        <p className="interest__err" role="alert">
          Couldn't send. Check your connection and try again.
        </p>
      )}
      <p className="muted interest__note">Only your name and email are sent, just to tell you when Pro opens.</p>
    </form>
  );
}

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
        <InterestForm />
        <button className="btn btn--ghost" onClick={onClose}>
          Maybe later
        </button>
      </div>
    </Sheet>
  );
}
