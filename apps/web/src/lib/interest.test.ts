import { describe, expect, it } from 'vitest';
import { checkInterest, interestPayload, sendInterest, WEB3FORMS_URL } from './interest';

const ok = { name: 'Ali', email: 'ali@example.com' };

describe('Pro interest form', () => {
  it('needs a name and a valid email', () => {
    expect(checkInterest(ok)).toBeNull();
    expect(checkInterest({ name: '  ', email: 'ali@example.com' })).toEqual({ name: 'Add your name' });
    expect(checkInterest({ name: 'Ali', email: 'ali@' })).toEqual({ email: 'Add a valid email' });
    expect(checkInterest({ name: 'a'.repeat(81), email: 'x' })).toEqual({
      name: 'Keep it under 80 characters',
      email: 'Add a valid email',
    });
  });

  it('sends only the name and email (plus key and subject)', () => {
    expect(interestPayload({ name: ' Ali ', email: ' ali@example.com ' }, 'K')).toEqual({
      access_key: 'K',
      subject: 'Posely Pro: new interest request',
      from_name: 'Posely',
      name: 'Ali',
      email: 'ali@example.com',
    });
  });

  it('posts JSON to Web3Forms and reports success', async () => {
    let seen: { url: string; body: unknown } | null = null;
    const fetchFn = (async (url: string, init: RequestInit) => {
      seen = { url, body: JSON.parse(String(init.body)) };
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }) as unknown as typeof fetch;
    expect(await sendInterest(ok, { key: 'K', fetchFn })).toBe('sent');
    expect(seen!.url).toBe(WEB3FORMS_URL);
    expect(Object.keys(seen!.body as object).sort()).toEqual(['access_key', 'email', 'from_name', 'name', 'subject']);
  });

  it('fails without a key, on errors, and on success:false', async () => {
    const reply = (status: number, body: unknown) =>
      (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
    expect(await sendInterest(ok, { key: '', fetchFn: reply(200, { success: true }) })).toBe('failed');
    expect(await sendInterest(ok, { key: 'K', fetchFn: reply(500, {}) })).toBe('failed');
    expect(await sendInterest(ok, { key: 'K', fetchFn: reply(200, { success: false }) })).toBe('failed');
    const offline = (async () => {
      throw new TypeError('offline');
    }) as unknown as typeof fetch;
    expect(await sendInterest(ok, { key: 'K', fetchFn: offline })).toBe('failed');
  });
});
