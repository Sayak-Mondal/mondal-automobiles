# Mondal Automobiles backend

One Cloudflare Worker that:

- saves booking requests from the website in a database (Cloudflare D1),
- emails the shop about each new booking (through Resend),
- signs people in with a 6-digit code sent to their email,
- serves the **admin website** at `admin.mondalautomobiles.com` and the **vendor portal** at `vendor.mondalautomobiles.com`
  (both built from `projects/admin`; the address decides which screens show),
- answers the **API** at `api.mondalautomobiles.com/v1`, the same API future phone apps can use.

Everything here fits in Cloudflare's and Resend's free plans at a garage's volume.

## One-time setup

You only do these steps once. Each step says who does it.

### 1. Move the domain's DNS to Cloudflare (owner, about 15 minutes)

The domain stays registered and paid at Hostinger. Only its DNS moves, so that Cloudflare can serve `api.` and `admin.`.

1. Create a free account at <https://dash.cloudflare.com/sign-up>.
2. Click **Add a domain**, enter `mondalautomobiles.com`, and choose the **Free** plan.
3. Cloudflare copies the existing records. Check that these four are there, and add any that are missing:
   - `A` `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (GitHub Pages)
   - `CNAME` `www` → `sayak-mondal.github.io`

   Set all of them to **DNS only** (grey cloud), which is what GitHub Pages expects.
4. Cloudflare shows two nameservers. In Hostinger go to **Domains → mondalautomobiles.com → DNS / Nameservers → Change nameservers**. Replace Hostinger's nameservers with Cloudflare's two.
5. Wait until Cloudflare emails that the domain is active. That is usually under an hour, and can take up to a day. The website keeps working the whole time.

### 2. Set up email sending (owner, about 10 minutes)

1. Create a free account at <https://resend.com>.
2. Go to **Domains → Add domain** and enter `mondalautomobiles.com`. Resend can add its DNS records to Cloudflare for you; otherwise copy them in by hand.
3. Go to **API Keys → Create API key** with "Sending access", and keep the key for step 4.

### 3. Create the database (developer)

```sh
cd api
npm install
npx wrangler login
npx wrangler d1 create mondal-automobiles
```

Copy the `database_id` that the last command prints into `wrangler.jsonc`, replacing `00000000-…`.

### 4. Add the secrets (developer)

```sh
npx wrangler secret put RESEND_API_KEY        # the key from step 2
```

Optional, but recommended once spam appears: create a Turnstile widget in Cloudflare (**Turnstile → Add widget**, domain `mondalautomobiles.com`), then run `npx wrangler secret put TURNSTILE_SECRET_KEY`. The website form also needs the widget's site key; ask the developer to add it.

### 5. Turn on automatic deploys (owner)

1. In Cloudflare go to **My Profile → API Tokens → Create Token** and use the **Edit Cloudflare Workers** template. Add the permission **Account → D1 → Edit**, and for zone resources pick **mondalautomobiles.com**.
2. In GitHub go to the repo's **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `CLOUDFLARE_API_TOKEN`: the token from the previous step
   - `CLOUDFLARE_ACCOUNT_ID`: shown on the right-hand side of the Cloudflare dashboard home page

From then on, every push that changes `api/` or `projects/admin/` tests and deploys the backend automatically (`.github/workflows/deploy-api.yml`).

### 6. Connect the website (developer)

In `src/app/booking.config.ts`, set `apiUrl: 'https://api.mondalautomobiles.com'`, then push. Bookings then appear in the admin website. If the backend is ever unreachable, the form falls back to the Web3Forms email.

### 7. First sign-in

Open <https://admin.mondalautomobiles.com> and sign in with an address listed in `ADMIN_EMAILS` (in `wrangler.jsonc`; currently `mondalautomobilesupport@gmail.com`). Then add Prabir, Arup and any vendors on the **Team** page.

Vendors sign in at <https://vendor.mondalautomobiles.com> with the email they were added with. When a booking is
assigned to them they get an email with a link to the job. In the portal they see only their own jobs, call the
customer, start and complete each job, and add notes. Every step shows in the booking's history in the admin
website, and the shop gets an email when a vendor completes a job. Admin notes stay internal.

## Working on it locally

```sh
npm run build:admin        # in the repo root: builds the admin website
cd api
npm run db:migrate:local   # creates the local database
npm run dev                # http://localhost:8787 (admin), http://localhost:8787/?portal=vendor (vendor portal)
npm test                   # tests run inside the Workers runtime with a throwaway database
```

Without `RESEND_API_KEY`, sign-in codes are printed in the `npm run dev` terminal instead of being emailed.

To change the database, add a new numbered file to `migrations/`, such as `0002_add_something.sql`. Never edit a migration that has already been deployed.

## API (v1)

Every response is JSON. When something goes wrong, the response is `{ "error": "message a person can read" }`.

To call a signed-in endpoint, send `Authorization: Bearer <token>`. A session lasts 60 days, and the same token works in a browser and in a phone app.

| Method | Path | Who | What |
|---|---|---|---|
| GET | `/v1/health` | anyone | `{ ok: true }` |
| POST | `/v1/bookings` | anyone | `{ name, phone, vehicle, service, turnstileToken? }` → `{ ref }` |
| POST | `/v1/auth/request-code` | anyone | `{ email }`: emails a 6-digit code if the email has access |
| POST | `/v1/auth/verify` | anyone | `{ email, code }` → `{ token, expiresAt, user }` |
| GET | `/v1/auth/me` | signed in | `{ user }` |
| POST | `/v1/auth/logout` | signed in | ends this session |
| GET | `/v1/admin/bookings` | admin | `?status=&q=&before=&limit=` → `{ bookings, hasMore, counts }` |
| GET | `/v1/admin/bookings/:id` | admin | `{ booking, events }` |
| PATCH | `/v1/admin/bookings/:id` | admin | `{ status?, notes?, assignedTo? }` |
| GET | `/v1/admin/users` | admin | everyone who can sign in |
| POST | `/v1/admin/users` | admin | `{ email, name, phone?, role: 'admin' \| 'vendor' }` |
| PATCH | `/v1/admin/users/:id` | admin | `{ name?, phone?, role?, active? }` |
| GET | `/v1/vendor/jobs` | vendor | their own jobs: `{ open, done }` |
| GET | `/v1/vendor/jobs/:id` | vendor | `{ job, notes }` (their own notes only) |
| PATCH | `/v1/vendor/jobs/:id` | vendor | `{ status?: 'assigned' \| 'in_progress' \| 'completed', note? }` |

A booking moves through these statuses: `new` → `confirmed` → `assigned` (to a vendor) → `in_progress` → `completed`. It can also become `cancelled`. Every change is recorded in the booking's history.

**Built in for later:**
- **Phone apps** (admin and vendor): they sign in with the same email-code flow and send the token in the same way.

**Safety measures:**
- Sign-in codes and session tokens are stored only as hashes.
- A code stops working after 5 wrong tries.
- Each email can request at most 5 codes an hour.
- Each internet address can send at most 10 bookings an hour.
- A hidden honeypot field catches spam bots.
- Only the website's own addresses can call the API from a browser.
- There must always be at least one active admin.
