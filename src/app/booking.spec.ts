import { BookingRequest, deliverOnline, formatDate, whatsAppMessage, whatsAppUrl } from './booking';

const request: BookingRequest = {
  name: 'Sayak Mondal',
  phone: '98765 43210',
  vehicle: 'Maruti Swift 2021',
  service: 'Diagnostic Scan',
  date: '2026-12-18',
};

describe('booking', () => {
  it('formats dates as dd-mm-yyyy and handles no date', () => {
    expect(formatDate('2026-12-18')).toBe('18-12-2026');
    expect(formatDate('')).toBe('Any day');
  });

  it('writes every detail into the WhatsApp message', () => {
    const message = whatsAppMessage(request);
    for (const part of ['Sayak Mondal', '98765 43210', 'Maruti Swift 2021', 'Diagnostic Scan', '18-12-2026']) {
      expect(message).toContain(part);
    }
  });

  it('builds a wa.me link with the message encoded', () => {
    const url = whatsAppUrl('919143277059', request);
    expect(url.startsWith('https://wa.me/919143277059?text=')).toBeTrue();
    expect(decodeURIComponent(url.split('text=')[1])).toBe(whatsAppMessage(request));
  });

  it('reports not-configured and sends nothing when no keys are set', async () => {
    const fetchSpy = spyOn(window, 'fetch');
    const result = await deliverOnline(request, { whatsappNumber: '1', web3formsAccessKey: '', googleSheetUrl: '' });
    expect(result).toBe('not-configured');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('emails through Web3Forms and posts to the sheet when configured', async () => {
    const fetchSpy = spyOn(window, 'fetch').and.callFake(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 }));
    const result = await deliverOnline(request, {
      whatsappNumber: '1',
      web3formsAccessKey: 'test-key',
      googleSheetUrl: 'https://script.google.com/macros/s/test/exec',
    });
    expect(result).toBe('delivered');
    const urls = fetchSpy.calls.allArgs().map((args) => String(args[0]));
    expect(urls).toContain('https://api.web3forms.com/submit');
    expect(urls).toContain('https://script.google.com/macros/s/test/exec');
    const emailBody = JSON.parse(String(fetchSpy.calls.allArgs().find((a) => String(a[0]).includes('web3forms'))![1]!.body));
    expect(emailBody.access_key).toBe('test-key');
    expect(emailBody.Vehicle).toBe('Maruti Swift 2021');
  });

  it('reports failed when every configured channel fails', async () => {
    spyOn(window, 'fetch').and.rejectWith(new TypeError('offline'));
    const result = await deliverOnline(request, {
      whatsappNumber: '1',
      web3formsAccessKey: 'test-key',
      googleSheetUrl: 'https://script.google.com/macros/s/test/exec',
    });
    expect(result).toBe('failed');
  });
});
