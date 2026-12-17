import type { Env } from '../env';
import { escapeHtml } from './util';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

/**
 * Sends an email through Resend (https://resend.com). Returns false when email is not set up
 * or Resend refuses, so callers can carry on.
 */
export async function sendMail(env: Env, mail: Mail): Promise<boolean> {
  if (!env.RESEND_API_KEY) {
    if (env.ENVIRONMENT === 'development') console.log(`[email not sent: no RESEND_API_KEY]\nTo: ${mail.to}\nSubject: ${mail.subject}\n${mail.text}`);
    return false;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        html: mail.html ?? `<pre style="font-family:inherit;white-space:pre-wrap">${escapeHtml(mail.text)}</pre>`,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      }),
    });
    if (!res.ok) console.error('Resend refused the email', res.status, await res.text());
    return res.ok;
  } catch (err) {
    console.error('Could not reach Resend', err);
    return false;
  }
}

/** Checks a Cloudflare Turnstile token. Skipped (allowed) when no secret is configured. */
export async function verifyTurnstile(env: Env, token: unknown, ip: string | undefined): Promise<boolean> {
  if (!env.TURNSTILE_SECRET_KEY) return true;
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const form = new FormData();
  form.append('secret', env.TURNSTILE_SECRET_KEY);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (err) {
    console.error('Could not reach Turnstile', err);
    return false;
  }
}
