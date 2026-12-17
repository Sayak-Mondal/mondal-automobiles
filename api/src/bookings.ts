import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { requireUser } from './auth';
import type { AppEnv, Env, User } from './env';
import { sendMail, verifyTurnstile } from './lib/services';
import { badRequest, bookingRef, isoIn, nowIso, optionalText, phone, readJson, sha256, text } from './lib/util';

export const STATUSES = ['new', 'confirmed', 'assigned', 'in_progress', 'completed', 'cancelled'] as const;
export type Status = (typeof STATUSES)[number];

const BOOKINGS_PER_IP_PER_HOUR = 10;

export interface BookingRow {
  id: number;
  ref: string;
  name: string;
  phone: string;
  vehicle: string;
  service: string;
  status: Status;
  assigned_to: number | null;
  assignee_name: string | null;
  notes: string;
  source: string;
  created_at: string;
  updated_at: string;
}

const toBooking = (b: BookingRow) => ({
  id: b.id,
  ref: b.ref,
  name: b.name,
  phone: b.phone,
  vehicle: b.vehicle,
  service: b.service,
  status: b.status,
  assignedTo: b.assigned_to ? { id: b.assigned_to, name: b.assignee_name ?? '' } : null,
  notes: b.notes,
  source: b.source,
  createdAt: b.created_at,
  updatedAt: b.updated_at,
});

export const SELECT_BOOKING = `SELECT b.*, COALESCE(NULLIF(u.name, ''), u.email) AS assignee_name
  FROM bookings b LEFT JOIN users u ON u.id = b.assigned_to`;

export async function addEvent(env: Env, bookingId: number, actor: User | null, type: string, detail: string) {
  await env.DB.prepare('INSERT INTO booking_events (booking_id, actor_id, type, detail, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(bookingId, actor?.id ?? null, type, detail, nowIso())
    .run();
}

/* ------------------------------------------------------------------ public ---- */

export const publicBookings = new Hono<AppEnv>();

publicBookings.post('/', async (c) => {
  const body = await readJson(c.req.raw);
  // Honeypot: real people never tick the hidden box. Pretend success so bots learn nothing.
  if (body['botcheck']) return c.json({ ok: true, ref: 'MA-RECEIVED' }, 201);

  const request = {
    name: text(body, 'name', 'Name', 2, 80),
    phone: phone(body),
    vehicle: text(body, 'vehicle', 'Vehicle', 1, 80),
    service: text(body, 'service', 'Service', 1, 80),
  };

  const ip = c.req.header('CF-Connecting-IP');
  if (!(await verifyTurnstile(c.env, body['turnstileToken'], ip))) {
    throw new HTTPException(400, { message: 'Could not confirm you are not a robot. Please refresh and try again.' });
  }
  const ipHash = ip ? await sha256(`ip:${ip}`) : null;
  if (ipHash) {
    const recent = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM bookings WHERE ip_hash = ? AND created_at > ?')
      .bind(ipHash, isoIn(-60 * 60 * 1000))
      .first<{ n: number }>();
    if ((recent?.n ?? 0) >= BOOKINGS_PER_IP_PER_HOUR) {
      throw new HTTPException(429, { message: 'Too many requests. Please call or WhatsApp us instead.' });
    }
  }

  const now = nowIso();
  const ref = bookingRef();
  const row = await c.env.DB.prepare(
    'INSERT INTO bookings (ref, name, phone, vehicle, service, ip_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
  )
    .bind(ref, request.name, request.phone, request.vehicle, request.service, ipHash, now, now)
    .first<{ id: number }>();
  await addEvent(c.env, row!.id, null, 'created', 'Requested on the website');

  c.executionCtx.waitUntil(
    sendMail(c.env, {
      to: c.env.SHOP_EMAIL,
      subject: `New service request ${ref}: ${request.service} for ${request.name}`,
      text: [
        `New service request ${ref}`,
        '',
        `Name: ${request.name}`,
        `Phone: ${request.phone}`,
        `Vehicle: ${request.vehicle}`,
        `Service: ${request.service}`,
        '',
        `Open it in the admin website: ${c.env.ADMIN_URL}/bookings/${row!.id}`,
      ].join('\n'),
    }),
  );
  return c.json({ ok: true, ref }, 201);
});

/* ------------------------------------------------------------------- admin ---- */

export const adminBookings = new Hono<AppEnv>();
adminBookings.use('*', requireUser('admin'));

/** List with optional ?status=new&q=search&before=<id>&limit=50 (newest first). Includes counts per status. */
adminBookings.get('/', async (c) => {
  const status = c.req.query('status');
  const q = (c.req.query('q') ?? '').trim().slice(0, 80);
  const before = Number(c.req.query('before')) || 0;
  const limit = Math.min(Math.max(Number(c.req.query('limit')) || 50, 1), 100);
  if (status && !(STATUSES as readonly string[]).includes(status)) badRequest('Unknown status.');

  const where: string[] = [];
  const args: unknown[] = [];
  if (status) where.push('b.status = ?'), args.push(status);
  if (before) where.push('b.id < ?'), args.push(before);
  if (q) {
    where.push("(b.name LIKE ? ESCAPE '\\' OR b.phone LIKE ? ESCAPE '\\' OR b.vehicle LIKE ? ESCAPE '\\' OR b.ref LIKE ? ESCAPE '\\')");
    const like = `%${q.replace(/[\\%_]/g, (ch) => '\\' + ch)}%`;
    args.push(like, like, like, like);
  }
  const sql = `${SELECT_BOOKING} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY b.id DESC LIMIT ?`;
  const [rows, counts] = await c.env.DB.batch([
    c.env.DB.prepare(sql).bind(...args, limit + 1),
    c.env.DB.prepare('SELECT status, COUNT(*) AS n FROM bookings GROUP BY status'),
  ]);
  const list = (rows.results as unknown as BookingRow[]).map(toBooking);
  const hasMore = list.length > limit;
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
  for (const r of counts.results as { status: Status; n: number }[]) byStatus[r.status] = r.n;
  return c.json({ bookings: list.slice(0, limit), hasMore, counts: byStatus });
});

adminBookings.get('/:id{[0-9]+}', async (c) => {
  const id = Number(c.req.param('id'));
  const booking = await c.env.DB.prepare(`${SELECT_BOOKING} WHERE b.id = ?`).bind(id).first<BookingRow>();
  if (!booking) throw new HTTPException(404, { message: 'Booking not found.' });
  const events = await c.env.DB.prepare(
    `SELECT e.id, e.type, e.detail, e.created_at AS createdAt, COALESCE(NULLIF(u.name, ''), u.email) AS actor
     FROM booking_events e LEFT JOIN users u ON u.id = e.actor_id WHERE e.booking_id = ? ORDER BY e.id`,
  )
    .bind(id)
    .all();
  return c.json({ booking: toBooking(booking), events: events.results });
});

/** Change status, notes and/or the assigned vendor. */
adminBookings.patch('/:id{[0-9]+}', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await readJson(c.req.raw);
  const actor = c.get('user');
  const db = c.env.DB;
  const current = await db.prepare(`${SELECT_BOOKING} WHERE b.id = ?`).bind(id).first<BookingRow>();
  if (!current) throw new HTTPException(404, { message: 'Booking not found.' });

  const notes = optionalText(body, 'notes', 'Notes', 2000);
  let status = current.status;
  if (body['status'] !== undefined) {
    if (!(STATUSES as readonly unknown[]).includes(body['status'])) badRequest('Unknown status.');
    status = body['status'] as Status;
  }
  let assignedTo = current.assigned_to;
  let assigneeName: string | null = null;
  let newVendor: User | null = null;
  if (body['assignedTo'] !== undefined) {
    if (body['assignedTo'] === null) assignedTo = null;
    else {
      const vendor = await db.prepare("SELECT * FROM users WHERE id = ? AND role = 'vendor' AND active = 1").bind(Number(body['assignedTo'])).first<User>();
      if (!vendor) badRequest('Choose an active vendor.');
      assignedTo = vendor.id;
      assigneeName = vendor.name || vendor.email;
      newVendor = vendor;
    }
  }
  if (status === 'assigned' && !assignedTo) badRequest('Choose a vendor before marking the booking as assigned.');

  const now = nowIso();
  await db
    .prepare('UPDATE bookings SET status = ?, notes = ?, assigned_to = ?, updated_at = ? WHERE id = ?')
    .bind(status, notes ?? current.notes, assignedTo, now, id)
    .run();
  if (status !== current.status) await addEvent(c.env, id, actor, 'status', `${current.status} → ${status}`);
  if (notes !== undefined && notes !== current.notes) await addEvent(c.env, id, actor, 'note', notes);
  if (assignedTo !== current.assigned_to) {
    await addEvent(c.env, id, actor, 'assigned', assignedTo ? `Assigned to ${assigneeName}` : 'Unassigned');
    // Tell the vendor straight away, with a link to the job in the vendor portal.
    if (newVendor) {
      c.executionCtx.waitUntil(
        sendMail(c.env, {
          to: newVendor.email,
          subject: `New job ${current.ref}: ${current.service}`,
          text: [
            'Mondal Automobiles has assigned you a new job.',
            '',
            `Reference: ${current.ref}`,
            `Service: ${current.service}`,
            `Car: ${current.vehicle}`,
            `Customer: ${current.name}, ${current.phone}`,
            '',
            `Open it in the vendor portal: ${c.env.VENDOR_URL}/jobs/${id}`,
          ].join('\n'),
        }),
      );
    }
  }

  const updated = await db.prepare(`${SELECT_BOOKING} WHERE b.id = ?`).bind(id).first<BookingRow>();
  return c.json({ booking: toBooking(updated!) });
});
