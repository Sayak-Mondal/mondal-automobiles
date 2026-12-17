import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { prettyPhone, whatsAppNumber } from './format';

describe('Admin App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] }).compileComponents();
  });

  it('creates the app', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });

  it('formats phone numbers for display and WhatsApp', () => {
    expect(prettyPhone('+919876543210')).toBe('+91 98765 43210');
    expect(prettyPhone('6290342589')).toBe('62903 42589');
    expect(whatsAppNumber('6290342589')).toBe('916290342589');
    expect(whatsAppNumber('+919876543210')).toBe('919876543210');
  });
});
