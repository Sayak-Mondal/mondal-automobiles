import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api, type Job } from './api';
import { App } from './app';
import { VENDOR_STATUS_LABELS, firstName, prettyPhone, whatsAppNumber } from './format';
import { detectPortal } from './portal';
import { JobDetail } from './vendor/job-detail';
import { Jobs } from './vendor/jobs';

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

describe('portal', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  };

  it('shows the vendor portal only at vendor.mondalautomobiles.com', () => {
    expect(detectPortal({ hostname: 'vendor.mondalautomobiles.com', search: '' }, memory())).toBe('vendor');
    expect(detectPortal({ hostname: 'admin.mondalautomobiles.com', search: '' }, memory())).toBe('admin');
    expect(detectPortal({ hostname: 'admin.mondalautomobiles.com', search: '?portal=vendor' }, memory())).toBe('admin');
  });

  it('lets local development switch with ?portal=vendor and remembers it', () => {
    const store = memory();
    expect(detectPortal({ hostname: 'localhost', search: '?portal=vendor' }, store)).toBe('vendor');
    expect(detectPortal({ hostname: 'localhost', search: '' }, store)).toBe('vendor');
    expect(detectPortal({ hostname: 'localhost', search: '?portal=admin' }, store)).toBe('admin');
  });
});

describe('vendor screens', () => {
  const job: Job = {
    id: 7,
    ref: 'MA-7KQ2XD',
    name: 'Mitali Roy',
    phone: '+919876543210',
    vehicle: 'Hyundai i20',
    service: 'Brake Service',
    status: 'assigned',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  let api: jasmine.SpyObj<Api>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<Api>('Api', ['jobs', 'job', 'updateJob']);
    await TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Api, useValue: api }] }).compileComponents();
  });

  const settle = async (fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('uses plain words for a vendor job status', () => {
    expect(VENDOR_STATUS_LABELS.assigned).toBe('Not started');
    expect(firstName('  Mitali Roy ')).toBe('Mitali');
  });

  it('lists the jobs to do with a call button, and says when there are none', async () => {
    api.jobs.and.resolveTo({ open: [job], done: [] });
    const fixture = TestBed.createComponent(Jobs);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.booking-name')?.textContent).toContain('Brake Service');
    expect(el.querySelector('.status')?.textContent).toContain('Not started');
    expect(el.querySelector('a.btn-call')?.getAttribute('href')).toBe('tel:+919876543210');

    fixture.componentRef.setInput('view', 'done');
    fixture.detectChanges();
    expect(el.querySelector('.empty')?.textContent).toContain('Jobs you finish will appear here.');
  });

  it('starts a job and adds a note', async () => {
    api.job.and.resolveTo({ job, notes: [] });
    api.updateJob.and.callFake(async (_id, changes) => ({
      job: { ...job, status: changes.status ?? 'in_progress' },
      notes: changes.note ? [{ id: 1, text: changes.note, createdAt: new Date().toISOString() }] : [],
    }));
    const fixture = TestBed.createComponent(JobDetail);
    fixture.componentRef.setInput('id', '7');
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;

    const start = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Start job'))!;
    start.click();
    await settle(fixture);
    expect(api.updateJob).toHaveBeenCalledWith(7, { status: 'in_progress' });
    expect(el.textContent).toContain('Mark as completed');

    const textarea = el.querySelector('textarea')!;
    textarea.value = 'Brake pads replaced';
    textarea.dispatchEvent(new Event('input'));
    await settle(fixture);
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Add note'))!.click();
    await settle(fixture);
    expect(api.updateJob).toHaveBeenCalledWith(7, { note: 'Brake pads replaced' });
    expect(el.querySelector('.notes-list')?.textContent).toContain('Brake pads replaced');
  });
});
