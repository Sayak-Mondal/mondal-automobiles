export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
  /** Comma-separated origins allowed to call the API from a browser. */
  ALLOWED_ORIGINS: string;
  /** Comma-separated emails that become admins the first time they sign in. */
  ADMIN_EMAILS: string;
  /** Where new-booking notifications go. */
  SHOP_EMAIL: string;
  /** Sender shown on emails, e.g. "Mondal Automobiles <no-reply@mondalautomobiles.com>". */
  MAIL_FROM: string;
  /** Link to the admin website, used in emails. */
  ADMIN_URL: string;
  /** Link to the vendor portal, used in emails to vendors. */
  VENDOR_URL: string;
  /** Secret: Resend API key. Without it, emails are not sent (codes are logged in local development). */
  RESEND_API_KEY?: string;
  /** Secret: Cloudflare Turnstile secret. Without it, the spam check is skipped. */
  TURNSTILE_SECRET_KEY?: string;
  /** Set to "development" locally so sign-in codes are logged when email is not set up. */
  ENVIRONMENT?: string;
}

export type Role = 'admin' | 'vendor';

export interface User {
  id: number;
  email: string;
  name: string;
  phone: string;
  role: Role;
  active: number;
  created_at: string;
}

export interface AppEnv {
  Bindings: Env;
  Variables: { user: User; tokenHash: string };
}
