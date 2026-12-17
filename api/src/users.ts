import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { publicUser, requireUser } from './auth';
import type { AppEnv, Role, User } from './env';
import { badRequest, email, optionalText, phone, readJson, text } from './lib/util';

const ROLES: Role[] = ['admin', 'vendor'];

const toUser = (u: User) => ({ ...publicUser(u), active: !!u.active, createdAt: u.created_at });

/** Admins manage who can sign in: other family members (admin) and partner vendors (vendor). */
export const adminUsers = new Hono<AppEnv>();
adminUsers.use('*', requireUser('admin'));

adminUsers.get('/', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM users ORDER BY active DESC, role, name, email').all<User>();
  return c.json({ users: rows.results.map(toUser) });
});

adminUsers.post('/', async (c) => {
  const body = await readJson(c.req.raw);
  const role = body['role'];
  if (!ROLES.includes(role as Role)) badRequest('Role must be admin or vendor.');
  const address = email(body);
  const name = text(body, 'name', 'Name', 2, 80);
  const tel = phone(body, 'phone', false);
  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(address).first();
  if (existing) throw new HTTPException(409, { message: 'Someone with this email already has access.' });
  const user = await c.env.DB.prepare('INSERT INTO users (email, name, phone, role) VALUES (?, ?, ?, ?) RETURNING *')
    .bind(address, name, tel, role)
    .first<User>();
  return c.json({ user: toUser(user!) }, 201);
});

adminUsers.patch('/:id{[0-9]+}', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await readJson(c.req.raw);
  const me = c.get('user');
  const db = c.env.DB;
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<User>();
  if (!user) throw new HTTPException(404, { message: 'User not found.' });

  const name = optionalText(body, 'name', 'Name', 80) ?? user.name;
  const tel = body['phone'] !== undefined ? phone(body, 'phone', false) : user.phone;
  let role = user.role;
  if (body['role'] !== undefined) {
    if (!ROLES.includes(body['role'] as Role)) badRequest('Role must be admin or vendor.');
    role = body['role'] as Role;
  }
  let active = user.active;
  if (body['active'] !== undefined) {
    if (typeof body['active'] !== 'boolean') badRequest('Active must be true or false.');
    active = body['active'] ? 1 : 0;
  }
  const losesAdmin = user.role === 'admin' && user.active && (role !== 'admin' || !active);
  if (losesAdmin && user.id === me.id) badRequest('You cannot remove your own admin access.');
  if (losesAdmin) {
    const admins = await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1").first<{ n: number }>();
    if ((admins?.n ?? 0) <= 1) badRequest('There must always be at least one admin.');
  }

  const statements = [db.prepare('UPDATE users SET name = ?, phone = ?, role = ?, active = ? WHERE id = ?').bind(name, tel, role, active, id)];
  // Switching someone off, or changing their role, signs them out everywhere.
  if (!active || role !== user.role) statements.push(db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id));
  await db.batch(statements);
  const updated = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<User>();
  return c.json({ user: toUser(updated!) });
});
