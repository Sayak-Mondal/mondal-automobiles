import { HTTPException } from 'hono/http-exception';

export const nowIso = (): string => new Date().toISOString();
export const isoIn = (ms: number): string => new Date(Date.now() + ms).toISOString();

const toHex = (buf: ArrayBuffer): string =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

/** A long random secret, safe to put in an Authorization header. */
export function randomToken(bytes = 32): string {
  const raw = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** A 6-digit sign-in code, uniformly random. */
export function randomCode(): string {
  const limit = 4_294_000_000; // largest multiple of 1,000,000 below 2^32, to avoid bias
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box);
  while (box[0] >= limit);
  return String(box[0] % 1_000_000).padStart(6, '0');
}

/** A short booking reference such as MA-7K3P9Q (no 0/O or 1/I to avoid confusion on the phone). */
export function bookingRef(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const raw = crypto.getRandomValues(new Uint8Array(6));
  return 'MA-' + [...raw].map((b) => alphabet[b % alphabet.length]).join('');
}

export function badRequest(message: string): never {
  throw new HTTPException(400, { message });
}

/** Reads a required string field, trimmed, within length limits. */
export function text(body: Record<string, unknown>, key: string, label: string, min: number, max: number): string {
  const value = typeof body[key] === 'string' ? (body[key] as string).trim().replace(/\s+/g, ' ') : '';
  if (value.length < min) badRequest(min > 0 && !value ? `${label} is required.` : `${label} is too short.`);
  if (value.length > max) badRequest(`${label} is too long.`);
  return value;
}

export function optionalText(body: Record<string, unknown>, key: string, label: string, max: number): string | undefined {
  if (body[key] === undefined) return undefined;
  if (typeof body[key] !== 'string') badRequest(`${label} must be text.`);
  const value = (body[key] as string).trim();
  if (value.length > max) badRequest(`${label} is too long.`);
  return value;
}

/** Indian or international phone number: keeps digits and a leading +. */
export function phone(body: Record<string, unknown>, key = 'phone', required = true): string {
  const raw = typeof body[key] === 'string' ? (body[key] as string).trim() : '';
  if (!raw && !required) return '';
  const cleaned = raw.replace(/[\s()-]/g, '');
  if (!/^\+?\d{10,15}$/.test(cleaned)) badRequest('Please enter a valid phone number.');
  return cleaned;
}

export function email(body: Record<string, unknown>, key = 'email'): string {
  const value = typeof body[key] === 'string' ? (body[key] as string).trim().toLowerCase() : '';
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) badRequest('Please enter a valid email address.');
  return value;
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // fall through
  }
  badRequest('Request body must be a JSON object.');
}

export const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

export const csv = (value: string | undefined): string[] =>
  (value ?? '').split(',').map((s) => s.trim()).filter(Boolean);
