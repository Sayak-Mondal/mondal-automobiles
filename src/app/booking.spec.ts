import { BookingRequest, deliverOnline, validateBooking } from './booking';

const request: BookingRequest = {
  name: 'Sayak Mondal',
  phone: '98765 43210',
  vehicle: 'Maruti Swift 2021',
  service: 'Diagnostic Scan',
};

describe('booking', () => {
  describe('validateBooking', () => {
    it('accepts a complete request', () => {
      expect(validateBooking(request)).toEqual({});
      expect(validateBooking({ ...request, phone: '+91 (98765) 43210' })).toEqual({});
    });

    it('explains every missing field, in form order', () => {
      const errors = validateBooking({ name: '', phone: '', vehicle: '', service: '' });
      expect(Object.keys(errors)).toEqual(['name', 'phone', 'vehicle', 'service']);
      expect(errors.name).toBe('Please enter your name.');
      expect(errors.phone).toBe('Please enter your mobile number.');
    });

    it('rejects a one-letter name and a short phone number', () => {
      const errors = validateBooking({ ...request, name: 'S', phone: '98765' });
      expect(errors.name).toBe('Please enter your full name.');
      expect(errors.phone).toContain('valid mobile number');
    });
  });

  it('reports not-configured and sends nothing when no channel is set', async () => {
    const fetchSpy = spyOn(window, 'fetch');
    const result = await deliverOnline(request, { apiUrl: '', web3formsAccessKey: '', googleSheetUrl: '' });
    expect(result.status).toBe('not-configured');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('emails through Web3Forms and posts to the sheet when configured', async () => {
    const fetchSpy = spyOn(window, 'fetch').and.callFake(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 }));
    const result = await deliverOnline(request, {
      apiUrl: '',
      web3formsAccessKey: 'test-key',
      googleSheetUrl: 'https://script.google.com/macros/s/test/exec',
    });
    expect(result).toEqual({ status: 'delivered' });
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
      apiUrl: 'https://api.mondalautomobiles.com',
      web3formsAccessKey: 'test-key',
      googleSheetUrl: '',
    });
    expect(result.status).toBe('failed');
  });

  it('saves to the backend first, returns its reference and sends no email', async () => {
    const fetchSpy = spyOn(window, 'fetch').and.callFake(async () =>
      new Response(JSON.stringify({ ok: true, ref: 'MA-TEST22' }), { status: 201 }));
    const result = await deliverOnline(request, {
      apiUrl: 'https://api.mondalautomobiles.com/',
      web3formsAccessKey: 'test-key',
      googleSheetUrl: '',
    });
    expect(result).toEqual({ status: 'delivered', ref: 'MA-TEST22' });
    expect(fetchSpy.calls.count()).toBe(1);
    const [url, init] = fetchSpy.calls.mostRecent().args;
    expect(String(url)).toBe('https://api.mondalautomobiles.com/v1/bookings');
    expect(JSON.parse(String(init!.body))).toEqual(request);
  });

  it('falls back to email when the backend cannot be reached', async () => {
    const fetchSpy = spyOn(window, 'fetch').and.callFake(async (input) =>
      String(input).includes('mondalautomobiles.com')
        ? new Response('{}', { status: 503 })
        : new Response(JSON.stringify({ success: true }), { status: 200 }));
    const result = await deliverOnline(request, {
      apiUrl: 'https://api.mondalautomobiles.com',
      web3formsAccessKey: 'test-key',
      googleSheetUrl: '',
    });
    expect(result).toEqual({ status: 'delivered' });
    expect(fetchSpy.calls.allArgs().map((a) => String(a[0]))).toContain('https://api.web3forms.com/submit');
  });
});
