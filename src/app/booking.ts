import { BookingConfig } from './booking.config';

export interface BookingRequest {
  name: string;
  phone: string;
  vehicle: string;
  service: string;
}

export type BookingField = keyof BookingRequest;
export type BookingErrors = Partial<Record<BookingField, string>>;

/** Outcome of sending a request: the backend, or failing that email and the Google Sheet. */
export type OnlineDelivery = 'delivered' | 'failed' | 'not-configured';

export interface DeliveryResult {
  status: OnlineDelivery;
  /** Booking reference from the backend, e.g. MA-7KQ2XD. Missing when the request went by email instead. */
  ref?: string;
}

const WEB3FORMS_URL = 'https://api.web3forms.com/submit';
const TIMEOUT_MS = 15000;

/**
 * Checks a request before it is sent, with the same rules the backend applies.
 * Returns a friendly message per problem field, in the order the fields appear on the form.
 */
export function validateBooking(request: BookingRequest): BookingErrors {
  const errors: BookingErrors = {};
  if (request.name.length < 2) {
    errors.name = request.name ? 'Please enter your full name.' : 'Please enter your name.';
  }
  const phone = request.phone.replace(/[\s()-]/g, '');
  if (!phone) {
    errors.phone = 'Please enter your mobile number.';
  } else if (!/^\+?\d{10,15}$/.test(phone)) {
    errors.phone = 'Please enter a valid mobile number, e.g. 98765 43210.';
  }
  if (!request.vehicle) errors.vehicle = "Please tell us your car's make and model.";
  if (!request.service) errors.service = 'Please choose a service.';
  return errors;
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

/**
 * Saves the request in the Mondal Automobiles backend.
 * Resolves once it is saved, with the booking reference if the backend sent one; resolves to null if it was not saved.
 */
export async function sendToApi(request: BookingRequest, apiUrl: string): Promise<{ ref?: string } | null> {
  try {
    const response = await fetch(`${apiUrl.replace(/\/$/, '')}/v1/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      keepalive: true,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body = (await response.json().catch(() => ({}))) as { ref?: unknown };
    return typeof body.ref === 'string' ? { ref: body.ref } : {};
  } catch {
    return null;
  }
}

/**
 * Delivers the request. The backend comes first; if it is not set up or cannot be reached,
 * the request goes to every other configured channel (email, Google Sheet) in parallel.
 */
export async function deliverOnline(request: BookingRequest, config: BookingConfig): Promise<DeliveryResult> {
  if (config.apiUrl) {
    const saved = await sendToApi(request, config.apiUrl);
    if (saved) return { status: 'delivered', ...saved };
  }
  const jobs: Promise<boolean>[] = [];
  if (config.web3formsAccessKey) jobs.push(sendEmail(request, config.web3formsAccessKey));
  if (config.googleSheetUrl) jobs.push(sendToSheet(request, config.googleSheetUrl));
  if (jobs.length === 0) return { status: 'not-configured' };
  const results = await Promise.all(jobs);
  return { status: results.some(Boolean) ? 'delivered' : 'failed' };
}
