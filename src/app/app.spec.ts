import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the hero heading', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Care for every car.');
  });

  it('should link to both family phone numbers', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('a[href="tel:+919143277059"]')).toBeTruthy();
    expect(compiled.querySelector('a[href="tel:+916290342589"]')).toBeTruthy();
    expect(compiled.querySelector('a[href="mailto:mondalautomobilesupport@gmail.com"]')).toBeTruthy();
  });

  it('should show the workshop on a map with a directions link', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const map = compiled.querySelector('#find-us iframe') as HTMLIFrameElement;
    expect(map.src).toContain('0x3a02770056649eb7');
    expect(compiled.querySelector('a[href="https://maps.app.goo.gl/BWGWbkmcY9Bb2Swa6"]')).toBeTruthy();
    expect(compiled.querySelector('a[href*="maps/dir/?api=1&destination=22.5286064,88.3516073"]')).toBeTruthy();
  });

  it('should show the FAQ and publish it as FAQPage structured data', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const questions = Array.from(compiled.querySelectorAll('#faq summary')).map((s) => s.textContent?.trim());
    expect(questions).toContain('Where is Mondal Automobiles located?');

    const schema = JSON.parse(document.getElementById('faq-schema')!.textContent!);
    expect(schema['@type']).toBe('FAQPage');
    expect(schema.mainEntity.map((q: { name: string }) => q.name)).toEqual(questions as string[]);
    expect(compiled.textContent).toContain('Lansdowne');
  });

  it('should present both sons as proprietors with their photos, and no reviews', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const people = Array.from(compiled.querySelectorAll('#family .person'));
    expect(people.map((p) => p.querySelector('h3')?.textContent?.trim())).toEqual(['Prabir Mondal', 'Arup Mondal']);
    for (const person of people) {
      expect(person.textContent).toContain('Proprietor');
      expect(person.textContent).toContain('Gopinath Mondal');
    }
    expect(compiled.querySelector('img[src="images/arup-mondal.jpg"]')).toBeTruthy();
    expect(compiled.querySelector('img[src="images/arup-mondal-avatar.jpg"]')).toBeTruthy();
    expect(compiled.textContent).not.toContain('Brother of Prabir');
    expect(compiled.querySelector('.testimonials, blockquote')).toBeNull();
  });

  it('should name all three sons and show no family group photo', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('#family .family-lead')?.textContent).toContain('Prabir, Arup and Bishwanath Mondal');
    expect(page.querySelector('img[src*="mondal-family"], img[srcset*="mondal-family"]')).toBeNull();
  });

  it('should send every Book a Service button straight to the booking form', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const bookLinks = Array.from(page.querySelectorAll('a')).filter(a => a.textContent?.includes('Book a Service'));
    expect(bookLinks.length).toBeGreaterThanOrEqual(2);
    bookLinks.forEach(a => expect(a.getAttribute('href')).toBe('#book'));
    expect(page.querySelector('#book.booking-form form')).toBeTruthy();
  });

  it('should show three generations of family', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.hero-stats')?.textContent).toContain('3Generations of family');
  });

  it('should show the founder and founding year', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Gopinath Mondal');
    expect(text).toContain('1970');
  });
});

describe('App booking form', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
  });

  function setup() {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const form = () => el.querySelector('#book form') as HTMLFormElement;
    const fill = (values: Record<string, string>) => {
      for (const [name, value] of Object.entries(values)) {
        (form().querySelector(`[name=${name}]`) as HTMLInputElement | HTMLSelectElement).value = value;
      }
    };
    const submit = () => form().dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    /** Lets the async send finish and re-renders until the selector appears. */
    const waitFor = async (selector: string) => {
      for (let i = 0; i < 50 && !el.querySelector(selector); i++) {
        await new Promise((resolve) => setTimeout(resolve, 10));
        fixture.detectChanges();
      }
    };
    return { fixture, el, form, fill, submit, waitFor };
  }

  const complete = { name: 'Sayak Mondal', phone: '98765 43210', vehicle: 'Maruti Swift 2021', service: 'Diagnostic Scan' };

  it('sends the request without leaving the page and shows a confirmation', async () => {
    const fetchSpy = spyOn(window, 'fetch').and.callFake(async () =>
      new Response(JSON.stringify({ ok: true, ref: 'MA-TEST22' }), { status: 201 }));
    const openSpy = spyOn(window, 'open');
    const { el, fill, submit, waitFor, fixture } = setup();
    fill(complete);
    submit();
    await waitFor('.booking-done');

    expect(openSpy).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(el.querySelector('#book form')).toBeNull();
    const done = el.querySelector('.booking-done')?.textContent ?? '';
    for (const part of ['Request received', 'Thank you, Sayak.', '98765 43210', 'MA-TEST22', 'Diagnostic Scan', 'Maruti Swift 2021']) {
      expect(done).toContain(part);
    }
    expect(el.textContent).not.toContain('WhatsApp');

    // "Book another service" brings back an empty form.
    (el.querySelector('.booking-done .btn-soft') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect((el.querySelector('#book [name=name]') as HTMLInputElement).value).toBe('');
  });

  it('shows a message under each field that needs fixing and sends nothing', () => {
    const fetchSpy = spyOn(window, 'fetch');
    const { el, fixture, fill, submit } = setup();
    fill({ phone: '123' });
    submit();
    fixture.detectChanges();

    expect(fetchSpy).not.toHaveBeenCalled();
    const messages = Array.from(el.querySelectorAll('.field-error')).map((e) => e.textContent?.trim());
    expect(messages).toEqual([
      'Please enter your name.',
      'Please enter a valid mobile number, e.g. 98765 43210.',
      "Please tell us your car's make and model.",
      'Please choose a service.',
    ]);
    expect(document.activeElement?.getAttribute('name')).toBe('name');
    expect(el.querySelector('[name=name]')?.getAttribute('aria-invalid')).toBe('true');

    // Typing in a field clears its message.
    const name = el.querySelector('[name=name]') as HTMLInputElement;
    name.value = 'Sayak';
    name.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelectorAll('.field-error').length).toBe(3);
  });

  it('keeps the details and offers a retry when the request cannot be sent', async () => {
    spyOn(window, 'fetch').and.rejectWith(new TypeError('offline'));
    const { el, fill, submit, waitFor } = setup();
    fill(complete);
    submit();
    await waitFor('.form-alert');

    expect(el.querySelector('.form-alert')?.textContent).toContain("didn't go through");
    expect(el.querySelector('.booking-done')).toBeNull();
    expect((el.querySelector('#book [name=name]') as HTMLInputElement).value).toBe('Sayak Mondal');
    expect((el.querySelector('#book button[type=submit]') as HTMLButtonElement).disabled).toBeFalse();
  });

  it('ignores submissions that tick the hidden spam trap', async () => {
    const fetchSpy = spyOn(window, 'fetch');
    const { form, fixture, fill, submit } = setup();
    fill(complete);
    (form().querySelector('[name=botcheck]') as HTMLInputElement).checked = true;
    submit();
    await fixture.whenStable();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
