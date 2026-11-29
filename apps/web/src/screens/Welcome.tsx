import { useState } from 'react';
import { Logo } from '../components/Logo';
import { IconShield } from '../components/Icons';
import { readAgeGate, recordAge } from '../lib/age';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function Welcome({ onDone }: { onDone: () => void }) {
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 100 }, (_, i) => thisYear - i);
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [blocked, setBlocked] = useState(() => readAgeGate() === 'blocked');

  if (blocked) {
    return (
      <main className="page page--center">
        <Logo size="lg" />
        <h1 className="h2">Posely is made for people 13 and up</h1>
        <p className="lead">Thanks for stopping by! Nothing you entered was saved.</p>
      </main>
    );
  }

  return (
    <main className="page welcome">
      <Logo size="lg" />
      <h1 className="h1">Look natural in every photo</h1>
      <ol className="steps">
        <li>
          <b>1</b> Pick a pose for the place you’re in
        </li>
        <li>
          <b>2</b> Match the outline — joints turn green
        </li>
        <li>
          <b>3</b> Hold it and take the shot
        </li>
      </ol>
      <p className="privacy">
        <IconShield />
        <span>
          <strong>Your camera never leaves your device.</strong> Body points are processed on the fly, never stored and
          never used to identify you.
        </span>
      </p>
      <form
        className="age"
        onSubmit={(e) => {
          e.preventDefault();
          if (!month || !year) return;
          if (recordAge(Number(year), Number(month))) onDone();
          else setBlocked(true);
        }}
      >
        <fieldset>
          <legend>When were you born?</legend>
          <div className="age__row">
            <label>
              <span className="sr-only">Birth month</span>
              <select value={month} onChange={(e) => setMonth(e.target.value)} required>
                <option value="">Month</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Birth year</span>
              <select value={year} onChange={(e) => setYear(e.target.value)} required>
                <option value="">Year</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted small">We only keep a yes/no age check, never your birth date.</p>
        </fieldset>
        <button className="btn btn--primary btn--wide" type="submit" disabled={!month || !year}>
          Start
        </button>
      </form>
    </main>
  );
}
