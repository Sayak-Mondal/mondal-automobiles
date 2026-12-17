import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, signal } from '@angular/core';
import { Icon, IconName } from './icon';
import { BookingErrors, BookingField, BookingRequest, deliverOnline, validateBooking } from './booking';
import { BOOKING_CONFIG } from './booking.config';

/** What the customer sees once their request has been received. */
interface BookingResult extends BookingRequest {
  firstName: string;
  /** Backend booking reference; missing when the request went by email instead. */
  ref?: string;
}

interface Service {
  icon: IconName;
  name: string;
  description: string;
  price: string;
}

interface Contact {
  name: string;
  first: string;
  initials: string;
  role: string;
  tel: string;
  display: string;
  photo?: string;
  portrait?: string;
}

const FOUNDED = 1970;

@Component({
  selector: 'app-root',
  imports: [Icon],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { '(window:scroll)': 'onScroll()', '(document:keydown.escape)': 'closeMenu()' },
})
export class App {
  protected readonly founded = FOUNDED;
  protected readonly currentYear = new Date().getFullYear();
  protected readonly years = this.currentYear - FOUNDED;

  protected readonly email = 'mondalautomobilesupport@gmail.com';
  /** Name and domain, so long addresses can wrap before the @ on small screens. */
  protected readonly emailParts = this.email.split('@');

  protected readonly location = {
    mapsUrl: 'https://maps.app.goo.gl/BWGWbkmcY9Bb2Swa6',
    directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=22.5286064,88.3516073',
  };

  protected readonly areas = [
    'Lansdowne', 'Bhowanipore', 'Bakul Bagan', 'Elgin Road', 'Hazra', 'Kalighat', 'Ballygunge', 'Minto Park',
  ];

  protected readonly faqs = [
    {
      q: 'Where is Mondal Automobiles located?',
      a: 'We are at 54, Sarat Bose Road (formerly Lansdowne Road), Bakul Bagan, Bhowanipore, Kolkata 700025, a short drive from Lansdowne, Elgin Road, Hazra and Kalighat.',
    },
    {
      q: 'What car services do you offer in Kolkata?',
      a: 'General car service, engine oil change, brake service, wheel alignment, battery service, AC repair, tyre replacement, denting and painting, computerised diagnostic scans, emergency repairs, classic car care and pre-purchase inspections.',
    },
    {
      q: 'How much does a car service cost?',
      a: 'A general service starts from ₹1,499, an engine oil change from ₹1,799 and a brake service from ₹2,999. Prices depend on your car model, parts and condition, and we share the final quote after inspection.',
    },
    {
      q: 'Why choose Mondal Automobiles for your car?',
      a: `We are a family-run motor garage serving Kolkata since ${FOUNDED}: founded by the late Gopinath Mondal and run today by his sons, Prabir Mondal and Arup Mondal. We give honest advice, use quality parts and keep you updated before and during every repair.`,
    },
    {
      q: 'Do you service classic and vintage cars?',
      a: 'Yes. We offer period-sensitive maintenance and restoration for classic and vintage cars, alongside servicing for modern cars.',
    },
    {
      q: 'How do I book a car service?',
      a: 'Fill in the appointment form on this page and we will call you back to confirm a time, call Prabir Mondal on +91 91432 77059 or Arup Mondal on +91 62903 42589, or email mondalautomobilesupport@gmail.com.',
    },
    {
      q: 'What are your working hours?',
      a: 'Monday to Saturday, 8:30 AM to 7:00 PM.',
    },
  ];

  protected readonly menuOpen = signal(false);
  protected readonly scrolled = signal(false);
  protected readonly sending = signal(false);
  protected readonly booking = signal<BookingResult | null>(null);
  /** Set when a request could not be sent; the customer's details stay in the form so they can try again. */
  protected readonly sendFailed = signal(false);
  protected readonly errors = signal<BookingErrors>({});
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly contacts: Contact[] = [
    {
      name: 'Prabir Mondal',
      first: 'Prabir',
      initials: 'PM',
      role: 'Proprietor · Son of the founder',
      tel: '+919143277059',
      display: '+91 91432 77059',
      photo: 'images/prabir-mondal-avatar.jpg',
      portrait: 'images/prabir-mondal.jpg',
    },
    {
      name: 'Arup Mondal',
      first: 'Arup',
      initials: 'AM',
      role: 'Proprietor · Son of the founder',
      tel: '+916290342589',
      display: '+91 62903 42589',
      photo: 'images/arup-mondal-avatar.jpg',
      portrait: 'images/arup-mondal.jpg',
    },
  ];

  protected readonly services: Service[] = [
    { icon: 'wrench', name: 'General Service', description: 'Complete inspection, fluid top-up and professional multipoint check.', price: '₹1,499 onwards' },
    { icon: 'droplet', name: 'Engine Oil Change', description: 'Premium engine oil and genuine-quality filter replacement.', price: '₹1,799 onwards' },
    { icon: 'disc', name: 'Brake Service', description: 'Brake pad, disc and drum inspection with precise servicing.', price: '₹2,999 onwards' },
    { icon: 'steering', name: 'Wheel Alignment', description: 'Advanced alignment and balancing for a smoother, safer ride.', price: '₹799 onwards' },
    { icon: 'battery', name: 'Battery Service', description: 'Battery health test, terminal cleaning and replacement support.', price: '₹499 onwards' },
    { icon: 'snowflake', name: 'AC Repair', description: 'AC cooling diagnosis, gas refill and complete air-filter care.', price: '₹1,999 onwards' },
    { icon: 'tyre', name: 'Tyre Replacement', description: 'Tyre inspection, fitting, balancing and puncture repair.', price: '₹400 onwards' },
    { icon: 'brush', name: 'Dent & Paint', description: 'Panel repair, paint matching and premium finish restoration.', price: '₹2,499 onwards' },
    { icon: 'scan', name: 'Diagnostic Scan', description: 'Computerized fault-code scan and expert fault diagnosis.', price: '₹699 onwards' },
    { icon: 'bolt', name: 'Emergency Repair', description: 'Priority assistance for breakdowns and urgent mechanical issues.', price: 'On request' },
    { icon: 'car', name: 'Classic Car Care', description: 'Period-sensitive restoration and maintenance for vintage vehicles.', price: 'Custom quote' },
    { icon: 'clipboard', name: 'Pre-Purchase Inspection', description: 'Detailed mechanical, body and performance assessment before buying.', price: '₹1,499 onwards' },
  ];

  protected readonly features = [
    { title: 'Honest Advice', text: 'Clear diagnosis and only the work your vehicle truly needs.' },
    { title: 'Experienced Hands', text: 'Five decades of practical know-how, passed down from father to son.' },
    { title: 'Quality Parts', text: 'Carefully selected components matched to your vehicle and budget.' },
    { title: 'Timely Updates', text: 'Approval and status updates before and during every repair.' },
  ];


  constructor() {
    const host = this.host;
    const destroyRef = inject(DestroyRef);
    this.addFaqSchema(inject(DOCUMENT));

    afterNextRender(() => {
      this.onScroll();
      const items = host.querySelectorAll('.reveal');
      if (!('IntersectionObserver' in window)) {
        items.forEach((el) => el.classList.add('in'));
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('in');
              observer.unobserve(entry.target);
            }
          }
        },
        { rootMargin: '0px 0px -60px 0px' },
      );
      items.forEach((el) => observer.observe(el));
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** Publishes the FAQ as schema.org FAQPage data, built from the same text shown on the page. */
  private addFaqSchema(doc: Document): void {
    if (doc.getElementById('faq-schema')) return; // already in the prerendered HTML
    const script = doc.createElement('script');
    script.id = 'faq-schema';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: this.faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    });
    doc.head.appendChild(script);
  }

  protected onScroll(): void {
    this.scrolled.set(window.scrollY > 8);
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected async submitBooking(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.sending()) return;

    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    if (data.get('botcheck')) return; // honeypot ticked: a spam bot, not a customer

    const field = (key: BookingField) => String(data.get(key) ?? '').trim();
    const request: BookingRequest = {
      name: field('name'),
      phone: field('phone'),
      vehicle: field('vehicle'),
      service: field('service'),
    };

    const errors = validateBooking(request);
    this.errors.set(errors);
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      form.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }

    this.sending.set(true);
    this.sendFailed.set(false);
    const result = await deliverOnline(request, BOOKING_CONFIG);
    this.sending.set(false);

    if (result.status !== 'delivered') {
      this.sendFailed.set(true);
      // Keep the message clear of the phone call bar at the bottom of the screen.
      this.afterRender(() => this.host.querySelector('.form-alert')?.scrollIntoView({ block: 'center' }));
      return;
    }
    this.booking.set({ ...request, firstName: request.name.split(/\s+/)[0], ref: result.ref });
    this.afterRender(() => {
      // The confirmation replaces the form: bring it into view (on phones the form is taller than the screen)
      // and move focus to it so screen readers announce it.
      const card = this.host.querySelector<HTMLElement>('#book');
      if (card && card.getBoundingClientRect().top < 80) card.scrollIntoView({ block: 'start' });
      this.host.querySelector<HTMLElement>('.booking-done-title')?.focus({ preventScroll: true });
    });
  }

  /** Clears a field's error as soon as the customer starts correcting it. */
  protected clearError(field: BookingField): void {
    if (!this.errors()[field]) return;
    this.errors.update((errors) => {
      const next = { ...errors };
      delete next[field];
      return next;
    });
  }

  protected bookAnother(): void {
    this.booking.set(null);
    this.errors.set({});
    this.afterRender(() => this.host.querySelector<HTMLElement>('#book [name="name"]')?.focus());
  }

  private afterRender(fn: () => void): void {
    afterNextRender(fn, { injector: this.injector });
  }
}
