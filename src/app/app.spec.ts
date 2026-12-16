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
    await fixture.whenStable();
    fixture.detectChanges();

    expect(openSpy).toHaveBeenCalledTimes(1);
    const url = String(openSpy.calls.mostRecent().args[0]);
    expect(url).toContain('https://wa.me/919143277059');
    expect(decodeURIComponent(url)).toContain('Maruti Swift 2021');
    const message = el.querySelector('.success-message')?.textContent ?? '';
    expect(message).toContain('Thank you, Sayak!');
    expect(message).toContain('Prabir Mondal');
  });

  it('ignores submissions that tick the hidden spam trap', async () => {
    const openSpy = spyOn(window, 'open');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const form = (fixture.nativeElement as HTMLElement).querySelector('form.booking-form') as HTMLFormElement;
    (form.querySelector('[name=botcheck]') as HTMLInputElement).checked = true;
    form.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(openSpy).not.toHaveBeenCalled();
  });
});
