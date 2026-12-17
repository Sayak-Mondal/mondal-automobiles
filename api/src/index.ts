import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { auth } from './auth';
import { adminBookings, publicBookings } from './bookings';
import type { AppEnv } from './env';
import { csv } from './lib/util';
import { adminUsers } from './users';
import { vendorJobs } from './vendor';

/**
 * Mondal Automobiles API, version 1.
 * The same API serves the admin website, the vendor portal, and later the admin and vendor apps.
 */
const api = new Hono<AppEnv>();

api.use('*', secureHeaders());
api.use(
  '*',
  cors({
    origin: (origin, c) => (csv(c.env.ALLOWED_ORIGINS).includes(origin) ? origin : null),
    allowMethods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowHeaders: ['Authorization', 'Content-Type'],
    maxAge: 86400,
  }),
);

api.get('/health', (c) => c.json({ ok: true }));
api.route('/auth', auth);
api.route('/bookings', publicBookings);
api.route('/admin/bookings', adminBookings);
api.route('/admin/users', adminUsers);
api.route('/vendor/jobs', vendorJobs);

api.all('*', (c) => c.json({ error: 'Not found.' }, 404));
api.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: 'Something went wrong. Please try again.' }, 500);
});

const app = new Hono<AppEnv>();
app.route('/v1', api);
// Everything outside /v1 is the admin website and vendor portal: one set of static files (projects/admin)
// that shows the vendor screens when opened at vendor.mondalautomobiles.com.
app.all('*', async (c) => (c.env.ASSETS ? c.env.ASSETS.fetch(c.req.raw) : c.text('Not found', 404)));

export default app;
