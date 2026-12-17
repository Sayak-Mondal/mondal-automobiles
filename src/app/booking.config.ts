/**
 * Where booking requests from the website are delivered.
 * Each channel is optional: leave a value empty to switch that channel off.
 * Setup steps for each one are in README.md under "Booking requests".
 */
export const BOOKING_CONFIG = {
  /** WhatsApp number that receives the pre-filled booking message: country code + number, digits only. */
  whatsappNumber: '919143277059',

  /**
   * The Mondal Automobiles backend (api/ folder). When set, requests are saved there and appear in the
   * admin website; email and the Google Sheet are then used only if the backend cannot be reached.
   */
  apiUrl: 'https://api.mondalautomobiles.com',

  /** Web3Forms access key (free, from https://web3forms.com). Requests are emailed to the address it was created for. */
  web3formsAccessKey: 'a0f2d52b-cbe7-4982-9506-edf163c55d08',

  /** URL of the Google Apps Script web app that appends rows to the bookings sheet (docs/google-sheet-booking.gs). */
  googleSheetUrl: '',
};

export type BookingConfig = typeof BOOKING_CONFIG;
