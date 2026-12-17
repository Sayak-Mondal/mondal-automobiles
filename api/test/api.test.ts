import { createExecutionContext, env, waitOnExecutionContext } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/index';

interface SentMail {
  to: string[];
  subject: string;
  text: string;
}

let sent: SentMail[] = [];

beforeEach(async () => {
  sent = [];
  // Storage is shared between tests here, so reset the hourly sign-in-code limit.
  await env.DB.prepare('DELETE FROM login_codes').run();
  // Never call real services from tests: capture emails, approve Turnstile only for the "good" token.
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url === 'https://api.resend.com/emails') {
      sent.push(JSON.parse(String(init?.body)));
      return Response.json({ id: 'email-1' });
    }
    if (url.startsWith('https://challenges.cloudflare.com/')) {
      const token = (init?.body as FormData).get('response');
      return Response.json({ success: token === 'good-token' });
    }
    throw new Error(`Unexpected outbound request to ${url}`);
  });
});
afterEach(() => vi.restoreAllMocks());

async function call(
  path: string,
  options: { method?: string; body?: unknown; token?: string; headers?: Record<string, string>; env?: object } = {},
) {
  const headers: Record<string, string> = { ...options.headers };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  const ctx = createExecutionContext();
  const res = await app.fetch(
    new Request(`https://api.mondalautomobiles.com${path}`, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
    { ...env, ...options.env },
    ctx,
  );
  await waitOnExecutionContext(ctx);
  const data = res.headers.get('Content-Type')?.includes('json') ? await res.json<any>() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

async function signIn(email: string): Promise<string> {
  await call('/v1/auth/request-code', { body: { email } });
  const mail = sent.findLast((m) => m.to[0] === email);
  if (!mail) throw new Error(`No code was emailed to ${email}`);
  const code = mail.text.match(/\b(\d{6})\b/)![1];
  const res = await call('/v1/auth/verify', { body: { email, code } });
  expect(res.status).toBe(200);
  return res.data.token;
}

const validBooking = { name: 'Rahul Sen', phone: '+91 98765 43210', vehicle: 'Maruti Swift', service: 'General Service' };

describe('health and routing', () => {
  it('answers the health check', async () => {
    expect((await call('/v1/health')).data).toEqual({ ok: true });
  });

  it('returns JSON 404 for unknown API paths', async () => {
    const res = await call('/v1/nope');
    expect(res.status).toBe(404);
    expect(res.data.error).toBe('Not found.');
  });

  it('allows the website origin and refuses others (CORS)', async () => {
    const ok = await call('/v1/health', { headers: { Origin: 'https://mondalautomobiles.com' } });
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe('https://mondalautomobiles.com');
    const other = await call('/v1/health', { headers: { Origin: 'https://evil.example' } });
    expect(other.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
});

describe('public booking', () => {
  it('saves a booking, returns a reference and emails the shop', async () => {
    const res = await call('/v1/bookings', { body: validBooking, headers: { 'CF-Connecting-IP': '203.0.113.1' } });
    expect(res.status).toBe(201);
    expect(res.data.ref).toMatch(/^MA-[2-9A-Z]{6}$/);

    const row = await env.DB.prepare('SELECT * FROM bookings WHERE ref = ?').bind(res.data.ref).first<any>();
    expect(row).toMatchObject({ name: 'Rahul Sen', phone: '+919876543210', vehicle: 'Maruti Swift', status: 'new' });
    expect(row.ip_hash).not.toContain('203.0.113.1');

    const mail = sent.find((m) => m.subject.includes(res.data.ref))!;
    expect(mail.to).toEqual([env.SHOP_EMAIL]);
    expect(mail.text).toContain('+919876543210');
  });

  it('rejects missing or invalid details with a clear message', async () => {
    const noName = await call('/v1/bookings', { body: { ...validBooking, name: '' } });
    expect(noName.status).toBe(400);
    expect(noName.data.error).toBe('Name is required.');
    const badPhone = await call('/v1/bookings', { body: { ...validBooking, phone: '12345' } });
    expect(badPhone.data.error).toBe('Please enter a valid phone number.');
    const notJson = await call('/v1/bookings', { body: ['x'] });
    expect(notJson.status).toBe(400);
  });

  it('quietly drops honeypot submissions', async () => {
    const before = await env.DB.prepare('SELECT COUNT(*) AS n FROM bookings').first<{ n: number }>();
    const res = await call('/v1/bookings', { body: { ...validBooking, botcheck: true } });
    expect(res.status).toBe(201);
    const after = await env.DB.prepare('SELECT COUNT(*) AS n FROM bookings').first<{ n: number }>();
    expect(after!.n).toBe(before!.n);
  });

  it('checks Turnstile when a secret is configured', async () => {
    const withSecret = { TURNSTILE_SECRET_KEY: 'secret' };
    expect((await call('/v1/bookings', { body: validBooking, env: withSecret })).status).toBe(400);
    expect((await call('/v1/bookings', { body: { ...validBooking, turnstileToken: 'bad' }, env: withSecret })).status).toBe(400);
    expect((await call('/v1/bookings', { body: { ...validBooking, turnstileToken: 'good-token' }, env: withSecret })).status).toBe(201);
  });

  it('limits how many bookings one address can send in an hour', async () => {
    const headers = { 'CF-Connecting-IP': '198.51.100.7' };
    for (let i = 0; i < 10; i++) expect((await call('/v1/bookings', { body: validBooking, headers })).status).toBe(201);
    expect((await call('/v1/bookings', { body: validBooking, headers })).status).toBe(429);
  });
});

describe('sign-in', () => {
  it('signs in a listed admin with an emailed code, and the code works only once', async () => {
    await call('/v1/auth/request-code', { body: { email: 'Owner@Example.com' } });
    const code = sent.at(-1)!.text.match(/\b(\d{6})\b/)![1];
    const ok = await call('/v1/auth/verify', { body: { email: 'owner@example.com', code } });
    expect(ok.status).toBe(200);
    expect(ok.data.user).toMatchObject({ email: 'owner@example.com', role: 'admin' });

    const me = await call('/v1/auth/me', { token: ok.data.token });
    expect(me.data.user.email).toBe('owner@example.com');

    const again = await call('/v1/auth/verify', { body: { email: 'owner@example.com', code } });
    expect(again.status).toBe(401);
  });

  it('gives strangers the same answer but sends them nothing', async () => {
    const res = await call('/v1/auth/request-code', { body: { email: 'stranger@example.com' } });
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(0);
  });

  it('locks a code after five wrong guesses', async () => {
    await call('/v1/auth/request-code', { body: { email: 'owner@example.com' } });
    const code = sent.at(-1)!.text.match(/\b(\d{6})\b/)![1];
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await call('/v1/auth/verify', { body: { email: 'owner@example.com', code: wrong } });
    expect((await call('/v1/auth/verify', { body: { email: 'owner@example.com', code } })).status).toBe(401);
  });

  it('limits code requests per email', async () => {
    for (let i = 0; i < 5; i++) await call('/v1/auth/request-code', { body: { email: 'limit@example.com' } });
    expect((await call('/v1/auth/request-code', { body: { email: 'limit@example.com' } })).status).toBe(429);
  });

  it('ends the session on logout', async () => {
    const token = await signIn('owner@example.com');
    expect((await call('/v1/auth/logout', { method: 'POST', token })).status).toBe(200);
    expect((await call('/v1/auth/me', { token })).status).toBe(401);
  });
});

describe('admin', () => {
  it('requires sign-in and the admin role', async () => {
    expect((await call('/v1/admin/bookings')).status).toBe(401);
    expect((await call('/v1/admin/bookings', { token: 'made-up' })).status).toBe(401);

    const admin = await signIn('owner@example.com');
    await call('/v1/admin/users', { token: admin, body: { email: 'vendor@example.com', name: 'Bose Tyres', role: 'vendor' } });
    const vendor = await signIn('vendor@example.com');
    expect((await call('/v1/admin/bookings', { token: vendor })).status).toBe(403);
  });

  it('lists, searches and updates bookings with a history', async () => {
    const admin = await signIn('owner@example.com');
    const { data } = await call('/v1/bookings', { body: { ...validBooking, name: 'Ananya Ghosh', vehicle: 'Honda City' } });

    const list = await call('/v1/admin/bookings?status=new&q=ghosh', { token: admin });
    expect(list.status).toBe(200);
    expect(list.data.bookings.map((b: any) => b.ref)).toContain(data.ref);
    expect(list.data.counts.new).toBeGreaterThan(0);
    const id = list.data.bookings.find((b: any) => b.ref === data.ref).id;

    const vendor = await call('/v1/admin/users', { token: admin, body: { email: 'garage2@example.com', name: 'Das Motors', role: 'vendor' } });
    const assignWithoutVendor = await call(`/v1/admin/bookings/${id}`, { method: 'PATCH', token: admin, body: { status: 'assigned' } });
    expect(assignWithoutVendor.status).toBe(400);

    const updated = await call(`/v1/admin/bookings/${id}`, {
      method: 'PATCH',
      token: admin,
      body: { status: 'assigned', assignedTo: vendor.data.user.id, notes: 'Customer prefers Saturday' },
    });
    expect(updated.status).toBe(200);
    expect(updated.data.booking).toMatchObject({ status: 'assigned', notes: 'Customer prefers Saturday', assignedTo: { name: 'Das Motors' } });

    const detail = await call(`/v1/admin/bookings/${id}`, { token: admin });
    expect(detail.data.events.map((e: any) => e.type)).toEqual(['created', 'status', 'note', 'assigned']);
    expect(detail.data.events[1]).toMatchObject({ detail: 'new → assigned', actor: 'owner@example.com' });

    expect((await call('/v1/admin/bookings/999999', { token: admin })).status).toBe(404);
    expect((await call(`/v1/admin/bookings/${id}`, { method: 'PATCH', token: admin, body: { status: 'done' } })).status).toBe(400);
  });

  it('manages users and protects the last admin', async () => {
    const admin = await signIn('owner@example.com');
    const me = (await call('/v1/auth/me', { token: admin })).data.user;

    const self = await call(`/v1/admin/users/${me.id}`, { method: 'PATCH', token: admin, body: { active: false } });
    expect(self.status).toBe(400);

    const dup = await call('/v1/admin/users', { token: admin, body: { email: 'owner@example.com', name: 'Again', role: 'admin' } });
    expect(dup.status).toBe(409);

    const created = await call('/v1/admin/users', { token: admin, body: { email: 'arup@example.com', name: 'Arup Mondal', role: 'admin', phone: '62903 42589' } });
    expect(created.status).toBe(201);
    expect(created.data.user.phone).toBe('6290342589');

    const arup = await signIn('arup@example.com');
    const off = await call(`/v1/admin/users/${created.data.user.id}`, { method: 'PATCH', token: admin, body: { active: false } });
    expect(off.data.user.active).toBe(false);
    expect((await call('/v1/auth/me', { token: arup })).status).toBe(401);

    const users = await call('/v1/admin/users', { token: admin });
    expect(users.data.users.map((u: any) => u.email)).toContain('arup@example.com');
  });
});
