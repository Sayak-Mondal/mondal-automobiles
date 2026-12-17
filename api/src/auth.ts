import { Hono, type MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv, Role, User } from './env';
import { sendMail } from './lib/services';
import { csv, email, isoIn, nowIso, randomCode, randomToken, readJson, sha256 } from './lib/util';

const CODE_TTL_MS = 10 * 60 * 1000;
const CODES_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;
const SESSION_TTL_MS = 60 * 24 * 60 * 60 * 1000; // 60 days

const codeHash = (address: string, code: string) => sha256(`login:${address}:${code}`);

/** What the apps get to know about the signed-in person. */
export const publicUser = (u: User) => ({ id: u.id, email: u.email, name: u.name, phone: u.phone, role: u.role });

/** Finds an active user, creating an admin on first sign-in if the email is listed in ADMIN_EMAILS. */
async function findOrBootstrapUser(env: AppEnv['Bindings'], address: string): Promise<User | null> {
  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(address).first<User>();
  if (user) return user.active ? user : null;
  if (!csv(env.ADMIN_EMAILS).map((e) => e.toLowerCase()).includes(address)) return null;
  return env.DB.prepare("INSERT INTO users (email, role) VALUES (?, 'admin') RETURNING *").bind(address).first<User>();
}

export const auth = new Hono<AppEnv>();

/** Step 1: ask for a code. Always answers the same way, so nobody can probe which emails have access. */
auth.post('/request-code', async (c) => {
  const address = email(await readJson(c.req.raw));
  const env = c.env;
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_codes WHERE email = ? AND created_at > ?')
    .bind(address, isoIn(-60 * 60 * 1000))
    .first<{ n: number }>();
  if ((recent?.n ?? 0) >= CODES_PER_HOUR) throw new HTTPException(429, { message: 'Too many codes requested. Please try again in an hour.' });

  const user = await findOrBootstrapUser(env, address);
  if (user) {
    const code = randomCode();
    await env.DB.prepare('INSERT INTO login_codes (email, code_hash, expires_at) VALUES (?, ?, ?)')
      .bind(address, await codeHash(address, code), isoIn(CODE_TTL_MS))
      .run();
    const send = sendMail(env, {
      to: address,
      subject: `${code} is your Mondal Automobiles sign-in code`,
      text: `Your sign-in code is ${code}.\n\nIt expires in 10 minutes. If you did not ask for it, you can ignore this email.`,
    });
    c.executionCtx.waitUntil(send);
  } else {
    // Count unknown addresses too, so the hourly limit behaves the same for everyone.
    await env.DB.prepare('INSERT INTO login_codes (email, code_hash, expires_at, used_at) VALUES (?, ?, ?, ?)')
      .bind(address, 'none', nowIso(), nowIso())
      .run();
  }
  return c.json({ ok: true, message: 'If this email has access, a 6-digit code is on its way.' });
});

/** Step 2: exchange the code for a session token (sent as "Authorization: Bearer <token>"). */
auth.post('/verify', async (c) => {
  const body = await readJson(c.req.raw);
  const address = email(body);
  const code = typeof body['code'] === 'string' ? body['code'].replace(/\s/g, '') : '';
  const invalid = () => new HTTPException(401, { message: 'That code is wrong or has expired. Please request a new one.' });
  if (!/^\d{6}$/.test(code)) throw invalid();

  const db = c.env.DB;
  const row = await db
    .prepare("SELECT id, code_hash, attempts FROM login_codes WHERE email = ? AND used_at IS NULL AND expires_at > ? AND code_hash <> 'none' ORDER BY id DESC LIMIT 1")
    .bind(address, nowIso())
    .first<{ id: number; code_hash: string; attempts: number }>();
  if (!row || row.attempts >= MAX_ATTEMPTS) throw invalid();
  if (row.code_hash !== (await codeHash(address, code))) {
    await db.prepare('UPDATE login_codes SET attempts = attempts + 1 WHERE id = ?').bind(row.id).run();
    throw invalid();
  }
  // Mark used only if still unused, so the same code can never open two sessions.
  const used = await db.prepare('UPDATE login_codes SET used_at = ? WHERE id = ? AND used_at IS NULL').bind(nowIso(), row.id).run();
  if (!used.meta.changes) throw invalid();

  const user = await db.prepare('SELECT * FROM users WHERE email = ? AND active = 1').bind(address).first<User>();
  if (!user) throw invalid();

  const token = randomToken();
  const now = nowIso();
  const expiresAt = isoIn(SESSION_TTL_MS);
  await db
    .prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at, user_agent) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(await sha256(token), user.id, now, expiresAt, now, (c.req.header('User-Agent') ?? '').slice(0, 200))
    .run();
  return c.json({ token, expiresAt, user: publicUser(user) });
});

/** Middleware: requires a valid session, optionally with one of the given roles. */
export function requireUser(...roles: Role[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const header = c.req.header('Authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw new HTTPException(401, { message: 'Please sign in.' });
    const tokenHash = await sha256(token);
    const user = await c.env.DB.prepare(
      'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1',
    )
      .bind(tokenHash, nowIso())
      .first<User>();
    if (!user) throw new HTTPException(401, { message: 'Your session has ended. Please sign in again.' });
    if (roles.length && !roles.includes(user.role)) throw new HTTPException(403, { message: 'You do not have access to this.' });
    c.set('user', user);
    c.set('tokenHash', tokenHash);
    c.executionCtx.waitUntil(c.env.DB.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?').bind(nowIso(), tokenHash).run());
    await next();
  };
}

auth.get('/me', requireUser(), (c) => c.json({ user: publicUser(c.get('user')) }));

auth.post('/logout', requireUser(), async (c) => {
  await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(c.get('tokenHash')).run();
  return c.json({ ok: true });
});
