import type { Status } from './api';

export const STATUS_LABELS: Record<Status, string> = {
  new: 'New',
  confirmed: 'Confirmed',
  assigned: 'Assigned',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const STATUSES = Object.keys(STATUS_LABELS) as Status[];

/** Status words a vendor sees: a job given to them is "Not started" until they start it. */
export const VENDOR_STATUS_LABELS: Record<Status, string> = {
  new: 'Not started',
  confirmed: 'Not started',
  assigned: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/** "5 min ago", "Yesterday, 4:30 pm", "12 Dec, 10:05 am" (Kolkata time). */
export function when(iso: string): string {
  const date = new Date(iso);
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const time = date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86400000);
  if (day(date) === day(today)) return `Today, ${time}`;
  if (day(date) === day(yesterday)) return `Yesterday, ${time}`;
  const sameYear = date.getFullYear() === today.getFullYear();
  return `${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric', timeZone: 'Asia/Kolkata' })}, ${time}`;
}

/** Digits for a wa.me link: 10-digit Indian numbers get the 91 country code. */
export function whatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

export function whatsAppLink(phone: string, name: string, service: string): string {
  const text = `Namaskar ${name}, this is Mondal Automobiles about your ${service} request.`;
  return `https://wa.me/${whatsAppNumber(phone)}?text=${encodeURIComponent(text)}`;
}

/** "+91 98765 43210" for display. */
export function prettyPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  if (digits.length === 10) return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  return phone;
}

/** when(), lower-cased where it follows other words: "Updated just now", "Updated today, 4:30 pm". */
export function whenInline(iso: string): string {
  return when(iso).replace(/^(Just now|Today|Yesterday)/, (word) => word.toLowerCase());
}
