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

  it('should name all three sons and show the family photo in the timeline', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('#family .family-lead')?.textContent).toContain('Prabir, Arup and Bishwanath Mondal');
    const thumb = page.querySelector<HTMLImageElement>('.timeline .tl-photo img');
    expect(thumb?.getAttribute('src')).toBe('images/mondal-family.jpg');
    expect(thumb?.getAttribute('loading')).toBe('lazy');
    expect(page.querySelector('.photo-dialog')).toBeNull();

    page.querySelector<HTMLButtonElement>('.tl-photo')!.click();
    fixture.detectChanges();
    const photo = page.querySelector<HTMLImageElement>('.photo-dialog img');
    expect(photo?.getAttribute('src')).toBe('images/mondal-family.jpg');
    expect(photo?.alt).toContain('Mondal family');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(page.querySelector('.photo-dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('should send every Book a Service button straight to the booking form', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const bookLinks = Array.from(page.querySelectorAll('a')).filter(a => a.textContent?.includes('Book a Service'));
    expect(bookLinks.length).toBeGreaterThanOrEqual(2);
    bookLinks.forEach(a => expect(a.getAttribute('href')).toBe('#book'));
    expect(page.querySelector('form#book.booking-form')).toBeTruthy();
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

  it('opens WhatsApp with the booking and shows a confirmation', async () => {
    const fetchSpy = spyOn(window, 'fetch').and.callFake(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 }));
    const openSpy = spyOn(window, 'open');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const form = el.querySelector('form.booking-form') as HTMLFormElement;
    (form.querySelector('[name=name]') as HTMLInputElement).value = 'Sayak Mondal';
    (form.querySelector('[name=phone]') as HTMLInputElement).value = '98765 43210';
    (form.querySelector('[name=vehicle]') as HTMLInputElement).value = 'Maruti Swift 2021';
    (form.querySelector('[name=service]') as HTMLSelectElement).value = 'Diagnostic Scan';

    form.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    // Wait for the async send to finish and the confirmation to render.
    for (let i = 0; i < 50 && !el.querySelector('.success-message'); i++) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      fixture.detectChanges();
    }

    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalled();
    const url = String(openSpy.calls.mostRecent().args[0]);
    expect(url).toContain('https://wa.me/919143277059');
    expect(decodeURIComponent(url)).toContain('Maruti Swift 2021');
    const message = el.querySelector('.success-message')?.textContent ?? '';
    expect(message).toContain('Thank you, Sayak!');
    expect(message).toContain('Prabir Mondal');
  });

  it('ignores submissions that tick the hidden spam trap', async () => {
    const fetchSpy = spyOn(window, 'fetch');
    const openSpy = spyOn(window, 'open');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const form = (fixture.nativeElement as HTMLElement).querySelector('form.booking-form') as HTMLFormElement;
    (form.querySelector('[name=botcheck]') as HTMLInputElement).checked = true;
    form.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(openSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
