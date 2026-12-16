# Mondal Automobiles

A responsive Angular website for Mondal Automobiles, a legacy garage founded in 1970 by the late Gopinath Mondal and run today by his son, Prabir Mondal.

## Included

- Responsive premium garage homepage
- Call links for Prabir Mondal (91432 77059) and his brother Arup Mondal (62903 42589)
- 1970 legacy section with founder tribute and family timeline
- 12 automobile services with approximate starting prices
- Why-us, customer testimonial and appointment sections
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

## Content note

Customer names, working details, review text and prices are sample content. Replace them with verified business information before public launch.

## Booking requests

When a customer presses **Request Appointment**, the request goes out on up to three channels at once.
All three are configured in [`src/app/booking.config.ts`](src/app/booking.config.ts); an empty value switches a channel off.

### 1. WhatsApp (on by default)

WhatsApp opens on the customer's device with the booking already written out, addressed to
`whatsappNumber` (Prabir Mondal, 91432 77059). The customer presses **Send**.
To use another number, change `whatsappNumber` (country code + number, digits only, e.g. `916290342589`).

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
