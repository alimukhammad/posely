/**
 * "Tell me when Pro opens" sign-ups (decided 2026-12-11). Each sign-up is
 * emailed to the owner through Web3Forms, with only the person's name and
 * email. This is the one place Posely sends anything off the device, and only
 * when the person submits the form.
 *
 * The Web3Forms access key is public by design (it only lets someone send a
 * form to the owner's inbox), so it lives in the code.
 */
import { load, save } from './storage';

export const WEB3FORMS_ACCESS_KEY = '';
export const WEB3FORMS_URL = 'https://api.web3forms.com/submit';

export interface Interest {
  name: string;
  email: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Field errors to show, or null when the form can be sent. */
export function checkInterest(v: Interest): Partial<Record<keyof Interest, string>> | null {
  const errors: Partial<Record<keyof Interest, string>> = {};
  if (!v.name.trim()) errors.name = 'Add your name';
  else if (v.name.trim().length > 80) errors.name = 'Keep it under 80 characters';
  if (!EMAIL_RE.test(v.email.trim())) errors.email = 'Add a valid email';
  else if (v.email.trim().length > 254) errors.email = 'That email is too long';
  return Object.keys(errors).length ? errors : null;
}

/** Exactly what Web3Forms receives: the key, a subject line, name and email. */
export function interestPayload(v: Interest, key = WEB3FORMS_ACCESS_KEY) {
  return {
    access_key: key,
    subject: 'Posely Pro: new interest request',
    from_name: 'Posely',
    name: v.name.trim(),
    email: v.email.trim(),
  };
}

export type SendResult = 'sent' | 'failed';

export async function sendInterest(
  v: Interest,
  opts: { key?: string; fetchFn?: typeof fetch } = {},
): Promise<SendResult> {
  const key = opts.key ?? WEB3FORMS_ACCESS_KEY;
  const fetchFn = opts.fetchFn ?? fetch;
  if (!key) return 'failed';
  try {
    const res = await fetchFn(WEB3FORMS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(interestPayload(v, key)),
    });
    if (!res.ok) return 'failed';
    const body = (await res.json().catch(() => null)) as { success?: boolean } | null;
    return body?.success ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

/** The name of someone who already signed up on this device, if any. */
export function signedUpName(): string | null {
  const v = load<unknown>('proInterest', null);
  return v && typeof v === 'object' && typeof (v as { name?: unknown }).name === 'string'
    ? (v as { name: string }).name
    : null;
}

export function rememberSignUp(name: string): void {
  save('proInterest', { name: name.trim() });
}

export const interestReady = (): boolean => WEB3FORMS_ACCESS_KEY.length > 0;
