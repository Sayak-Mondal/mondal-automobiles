/**
 * Google Apps Script for the Mondal Automobiles booking sheet.
 * Each booking from the website becomes a new row in the "Bookings" tab.
 * Setup steps: README.md, "Booking requests" > "Google Sheet".
 */
const SHEET_NAME = 'Bookings';
const HEADERS = ['Received', 'Name', 'Phone', 'Vehicle', 'Service', 'Preferred date', 'Status'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = spreadsheet.getSheetByName(SHEET_NAME);
    if (!sheet) {
      sheet = spreadsheet.insertSheet(SHEET_NAME);
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    }

    const data = JSON.parse(e.postData.contents);
    sheet.appendRow([
      new Date(),
      clean(data.name),
      clean(data.phone),
      clean(data.vehicle),
      clean(data.service),
      clean(data.date),
      'New',
    ]);

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

/** Trims long input and stops text like "=HYPERLINK(...)" or "+91..." being read as a formula. */
function clean(value) {
  const text = String(value || '').slice(0, 200);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}
