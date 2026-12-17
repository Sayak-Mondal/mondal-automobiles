import { BookingConfig } from './booking.config';

export interface BookingRequest {
  name: string;
  phone: string;
  vehicle: string;
  service: string;
}

/** Outcome of the email and Google Sheet channels together. */
export type OnlineDelivery = 'delivered' | 'failed' | 'not-configured';

const WEB3FORMS_URL = 'https://api.web3forms.com/submit';
const TIMEOUT_MS = 15000;

export function whatsAppMessage(request: BookingRequest): string {
  return [
    "Hello Mondal Automobiles, I'd like to book a service.",
    '',
    `Name: ${request.name}`,
    `Phone: ${request.phone}`,
    `Vehicle: ${request.vehicle}`,
    `Service: ${request.service}`,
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
      body: JSON.stringify(request),
      keepalive: true,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return true;
  } catch {
    return false;
  }
}

/** Saves the request in the Mondal Automobiles backend. Resolves to true only when the backend confirms it. */
export async function sendToApi(request: BookingRequest, apiUrl: string): Promise<boolean> {
  try {
    const response = await fetch(`${apiUrl.replace(/\/$/, '')}/v1/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      keepalive: true,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Delivers the request online. The backend comes first; if it is not set up or cannot be reached,
 * the request goes to every other configured channel (email, Google Sheet) in parallel.
 */
export async function deliverOnline(request: BookingRequest, config: BookingConfig): Promise<OnlineDelivery> {
  if (config.apiUrl && (await sendToApi(request, config.apiUrl))) return 'delivered';
  const jobs: Promise<boolean>[] = [];
  if (config.web3formsAccessKey) jobs.push(sendEmail(request, config.web3formsAccessKey));
  if (config.googleSheetUrl) jobs.push(sendToSheet(request, config.googleSheetUrl));
  if (jobs.length === 0) return 'not-configured';
  const results = await Promise.all(jobs);
  return results.some(Boolean) ? 'delivered' : 'failed';
}
