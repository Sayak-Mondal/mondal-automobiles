import { BookingConfig } from './booking.config';

export interface BookingRequest {
  name: string;
  phone: string;
  vehicle: string;
  service: string;
  /** yyyy-mm-dd from the date input, or empty when no date was picked. */
  date: string;
}

/** Outcome of the email and Google Sheet channels together. */
export type OnlineDelivery = 'delivered' | 'failed' | 'not-configured';

const WEB3FORMS_URL = 'https://api.web3forms.com/submit';
const TIMEOUT_MS = 15000;

export function formatDate(isoDate: string): string {
  if (!isoDate) return 'Any day';
  const [year, month, day] = isoDate.split('-');
  return `${day}-${month}-${year}`;
}

export function whatsAppMessage(request: BookingRequest): string {
  return [
    "Hello Mondal Automobiles, I'd like to book a service.",
    '',
    `Name: ${request.name}`,
    `Phone: ${request.phone}`,
    `Vehicle: ${request.vehicle}`,
    `Service: ${request.service}`,
    `Preferred date: ${formatDate(request.date)}`,
  ].join('\n');
}

export function whatsAppUrl(number: string, request: BookingRequest): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(whatsAppMessage(request))}`;
}

/** Emails the request through Web3Forms. Resolves to true only when Web3Forms confirms it. */
export async function sendEmail(request: BookingRequest, accessKey: string): Promise<boolean> {
  try {
    const response = await fetch(WEB3FORMS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: accessKey,
        subject: `New booking: ${request.service} for ${request.name}`,
        from_name: 'Mondal Automobiles website',
        Name: request.name,
        Phone: request.phone,
        Vehicle: request.vehicle,
        Service: request.service,
        'Preferred date': formatDate(request.date),
      }),
      keepalive: true,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const result = (await response.json()) as { success?: boolean };
    return response.ok && result.success === true;
  } catch {
    return false;
  }
}

/**
 * Appends the request to the Google Sheet through the Apps Script web app.
 * Apps Script does not send CORS headers, so the request is sent "no-cors" and the
 * response cannot be read: a request that reaches the server counts as delivered.
 */
export async function sendToSheet(request: BookingRequest, scriptUrl: string): Promise<boolean> {
  try {
    await fetch(scriptUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...request, date: formatDate(request.date) }),
      keepalive: true,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return true;
  } catch {
    return false;
  }
}

/** Sends the request to every configured online channel (email, Google Sheet) in parallel. */
export async function deliverOnline(request: BookingRequest, config: BookingConfig): Promise<OnlineDelivery> {
  const jobs: Promise<boolean>[] = [];
  if (config.web3formsAccessKey) jobs.push(sendEmail(request, config.web3formsAccessKey));
  if (config.googleSheetUrl) jobs.push(sendToSheet(request, config.googleSheetUrl));
  if (jobs.length === 0) return 'not-configured';
  const results = await Promise.all(jobs);
  return results.some(Boolean) ? 'delivered' : 'failed';
}
