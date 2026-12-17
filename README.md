# Mondal Automobiles

A responsive Angular website for Mondal Automobiles, a legacy garage founded in 1970 by the late Gopinath Mondal and run today by his sons, Prabir Mondal and Arup Mondal (proprietors).

## Included

- Responsive premium garage homepage
- Call links for Prabir Mondal (91432 77059) and his brother Arup Mondal (62903 42589)
- 1970 legacy section with founder tribute and family timeline
- 12 automobile services with approximate starting prices
- Proprietors, why-us, FAQ, appointment and map sections
- Mobile navigation and accessible call links

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:4200/`.

## Production build

```bash
npm run build
```

The compiled website is written to `dist/mondal-automobiles`.

## Backend and admin website

This repository holds these parts:

| Part | Folder | Address | Hosting |
|---|---|---|---|
| Public website | `src/` | mondalautomobiles.com | GitHub Pages |
| Admin website | `projects/admin/` | admin.mondalautomobiles.com | Cloudflare (served by the backend) |
| Vendor portal | `projects/admin/src/app/vendor/` | vendor.mondalautomobiles.com | Cloudflare (same files as the admin website) |
| Backend API | `api/` | api.mondalautomobiles.com | Cloudflare Workers + D1 database |

The admin website lets the family see every booking, call or WhatsApp the customer, change a booking's status, add notes, assign the work to a vendor, and manage who can sign in.
Vendors use the vendor portal to see only the jobs assigned to them, call the customer, start and complete each job, and leave notes for the family. One-time setup, local development and the API reference are in [`api/README.md`](api/README.md).

```bash
npm run build:admin   # build the admin website
npm run test:admin    # test it
```

## Content note

Prices are indicative starting estimates; keep them in step with the workshop's current rates.

## Booking requests

When a customer presses **Request Appointment**, the form checks each field and shows a message under any
that need fixing. The request is then sent in the background and the customer stays on the page:

- **Sent:** the form is replaced by a "Request received" panel with the booking reference, a summary, a
  **Call** button and **Book another service**.
- **Not sent:** a message asks them to try again or call, and everything they typed stays in the form.

Where the request goes is configured in [`src/app/booking.config.ts`](src/app/booking.config.ts); an empty value switches a channel off.

### 1. Backend (`apiUrl`)

Saved in the backend, where it appears in the admin website and is emailed to the shop. The confirmation
shows the booking reference the backend returns (for example `MA-7KQ2XD`). If the backend cannot be reached,
the request goes to the channels below instead.

### 2. Email (Web3Forms)

1. Go to <https://web3forms.com>, enter the email address that should receive bookings, and click **Create Access Key**.
2. Copy the access key from the email Web3Forms sends.
3. Paste it into `web3formsAccessKey` in `booking.config.ts`.

The key is meant to sit in website code; it can only send email to the address it was made for.

### 3. Google Sheet

1. Create a new Google Sheet (for example "Mondal Automobiles Bookings").
2. In the sheet, open **Extensions → Apps Script**, delete the sample code, and paste in
   [`docs/google-sheet-booking.gs`](docs/google-sheet-booking.gs). Save.
3. Click **Deploy → New deployment**, choose type **Web app**, set
   *Execute as*: **Me** and *Who has access*: **Anyone**, then **Deploy** and allow the permissions it asks for.
4. Copy the **Web app URL** (it ends in `/exec`) into `googleSheetUrl` in `booking.config.ts`.

Bookings appear in a **Bookings** tab, one row each, with a **Status** column the family can update.
If you change the script later, use **Deploy → Manage deployments → Edit → New version** so the URL stays the same.

## Domain

The site is served by GitHub Pages at <https://mondalautomobiles.com>, registered at Hostinger.
DNS at Hostinger points `@` to GitHub Pages' A records (185.199.108–111.153) and `www` to `sayak-mondal.github.io`.
The site is built for the domain root (base href `/`). The custom domain is set in the repo's
Settings → Pages, so `sayak-mondal.github.io/mondal-automobiles/` redirects to <https://mondalautomobiles.com>.
