import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { requireUser } from './auth';
import { addEvent, SELECT_BOOKING, type BookingRow, type Status } from './bookings';
import type { AppEnv, Env, User } from './env';
import { sendMail } from './lib/services';
import { badRequest, nowIso, optionalText, readJson } from './lib/util';

/**
 * The vendor portal: a vendor sees and updates only the jobs assigned to them.
 * They can start and complete a job and leave notes; cancelling and reassigning stay with the admins.
 * Admin notes on a booking are internal and are not shown here.
 */
export const vendorJobs = new Hono<AppEnv>();
vendorJobs.use('*', requireUser('vendor'));

/** Statuses a vendor can set. "Assigned" lets them undo a job they started by mistake. */
const VENDOR_STATUSES: readonly Status[] = ['assigned', 'in_progress', 'completed'];
const CLOSED: readonly Status[] = ['completed', 'cancelled'];

/** What a vendor gets to see about a booking. */
const toJob = (b: BookingRow) => ({
  id: b.id,
  ref: b.ref,
  name: b.name,
  phone: b.phone,
  vehicle: b.vehicle,
  service: b.service,
  status: b.status,
  createdAt: b.created_at,
  updatedAt: b.updated_at,
});

async function findJob(env: Env, id: number, vendor: User): Promise<BookingRow> {
  const row = await env.DB.prepare(`${SELECT_BOOKING} WHERE b.id = ? AND b.assigned_to = ?`).bind(id, vendor.id).first<BookingRow>();
  if (!row) throw new HTTPException(404, { message: 'Job not found. It may have been moved to someone else.' });
  return row;
}

/** The vendor's own notes on a job, newest first. */
async function notesFor(env: Env, bookingId: number, vendor: User) {
  const rows = await env.DB.prepare(
    "SELECT id, detail AS text, created_at AS createdAt FROM booking_events WHERE booking_id = ? AND actor_id = ? AND type = 'note' ORDER BY id DESC",
  )
    .bind(bookingId, vendor.id)
    .all<{ id: number; text: string; createdAt: string }>();
  return rows.results;
}

/** Open jobs (work in progress first) and the 50 most recently finished ones. */
vendorJobs.get('/', async (c) => {
  const rows = await c.env.DB.prepare(`${SELECT_BOOKING} WHERE b.assigned_to = ? ORDER BY b.updated_at DESC LIMIT 300`)
    .bind(c.get('user').id)
    .all<BookingRow>();
  const jobs = rows.results.map(toJob);
  const open = jobs
    .filter((j) => !CLOSED.includes(j.status))
    .sort((a, b) => Number(b.status === 'in_progress') - Number(a.status === 'in_progress'));
  const done = jobs.filter((j) => CLOSED.includes(j.status)).slice(0, 50);
  return c.json({ open, done });
});

vendorJobs.get('/:id{[0-9]+}', async (c) => {
  const me = c.get('user');
  const job = await findJob(c.env, Number(c.req.param('id')), me);
  return c.json({ job: toJob(job), notes: await notesFor(c.env, job.id, me) });
});

/** Body: { status?: 'assigned' | 'in_progress' | 'completed', note?: string } */
vendorJobs.patch('/:id{[0-9]+}', async (c) => {
  const me = c.get('user');
  const body = await readJson(c.req.raw);
  const current = await findJob(c.env, Number(c.req.param('id')), me);
  if (current.status === 'cancelled') throw new HTTPException(409, { message: 'This job was cancelled, so it can no longer be changed.' });

  const note = optionalText(body, 'note', 'Note', 1000);
  let status: Status = current.status;
  if (body['status'] !== undefined) {
    if (!VENDOR_STATUSES.includes(body['status'] as Status)) badRequest('A job can be marked as not started, in progress or completed.');
    status = body['status'] as Status;
  }
  if (status === current.status && !note) badRequest('Nothing to update.');

  const db = c.env.DB;
  await db.prepare('UPDATE bookings SET status = ?, updated_at = ? WHERE id = ? AND assigned_to = ?')
    .bind(status, nowIso(), current.id, me.id)
    .run();
  if (status !== current.status) await addEvent(c.env, current.id, me, 'status', `${current.status} → ${status}`);
  if (note) await addEvent(c.env, current.id, me, 'note', note);

  if (status === 'completed' && current.status !== 'completed') {
    const vendorName = me.name || me.email;
    c.executionCtx.waitUntil(
      sendMail(c.env, {
        to: c.env.SHOP_EMAIL,
        subject: `Job ${current.ref} completed by ${vendorName}`,
        text: [
          `${vendorName} has marked job ${current.ref} as completed.`,
          '',
          `Service: ${current.service}`,
          `Car: ${current.vehicle}`,
          `Customer: ${current.name}, ${current.phone}`,
          ...(note ? ['', `Their note: ${note}`] : []),
          '',
          `Open it in the admin website: ${c.env.ADMIN_URL}/bookings/${current.id}`,
        ].join('\n'),
      }),
    );
  }

  const updated = await findJob(c.env, current.id, me);
  return c.json({ job: toJob(updated), notes: await notesFor(c.env, current.id, me) });
});
